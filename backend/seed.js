// ============================================================
// seed.js — Database seeding script
// ============================================================
// Run with:  node seed.js        (from /backend directory)
//        or: npm run seed
//
// This script will:
//   1. DETACH DELETE all nodes (clean slate)
//   2. Create 5 Teams
//   3. Create 10 Components wired in a realistic microservice chain
//   4. Create 15 Tasks assigned to teams and depending on components
//
// ALL queries use Cypher parameterization — no string injection.
// Sessions are always closed in finally blocks.
// ============================================================

// Load .env automatically — works whether run via `node seed.js`
// or `npm run seed` (so you never need to pass --env-file manually)
import 'dotenv/config';
import neo4j from 'neo4j-driver';

const { COGNODB_URI, COGNODB_PASSWORD } = process.env;

if (!COGNODB_URI || !COGNODB_PASSWORD) {
  console.error('❌  Missing COGNODB_URI or COGNODB_PASSWORD in environment.');
  process.exit(1);
}

const driver = neo4j.driver(
  COGNODB_URI,
  neo4j.auth.basic('cognodb', COGNODB_PASSWORD)
);

// ── Seed data ────────────────────────────────────────────────

const TEAMS = [
  { id: 'team-1', name: 'Platform Engineering' },
  { id: 'team-2', name: 'Frontend Guild' },
  { id: 'team-3', name: 'Data Engineering' },
  { id: 'team-4', name: 'Security & Auth' },
  { id: 'team-5', name: 'DevOps & SRE' },
];

// Microservice chain (realistic dependency order):
//   Web Frontend
//     → API Gateway
//       → Auth API     → User DB (Postgres replica)
//       → Products API → Product DB
//                      → Cache (Redis)
//       → Orders API   → Orders DB
//                      → Message Queue
//   Monitoring Stack   → (no deps — leaf node)
const COMPONENTS = [
  { id: 'comp-1',  name: 'Web Frontend',    status: 'Healthy',  description: 'React SPA served via CDN' },
  { id: 'comp-2',  name: 'API Gateway',     status: 'Healthy',  description: 'Kong-based reverse proxy and rate limiter' },
  { id: 'comp-3',  name: 'Auth API',        status: 'Failing',  description: 'JWT issuance & OAuth2 service' },
  { id: 'comp-4',  name: 'User DB',         status: 'Healthy',  description: 'PostgreSQL replica for user profiles' },
  { id: 'comp-5',  name: 'Products API',    status: 'Healthy',  description: 'Catalog and inventory microservice' },
  { id: 'comp-6',  name: 'Product DB',      status: 'Healthy',  description: 'MongoDB collection for product data' },
  { id: 'comp-7',  name: 'Cache (Redis)',   status: 'Healthy',  description: 'Shared Redis cluster for hot data' },
  { id: 'comp-8',  name: 'Orders API',      status: 'Healthy',  description: 'Order lifecycle and fulfilment service' },
  { id: 'comp-9',  name: 'Orders DB',       status: 'Failing',  description: 'PostgreSQL primary for orders (high write)' },
  { id: 'comp-10', name: 'Message Queue',   status: 'Healthy',  description: 'RabbitMQ for async event processing' },
];

// comp-X DEPENDS_ON comp-Y means comp-X needs comp-Y to function.
const COMPONENT_DEPS = [
  ['comp-1',  'comp-2'],   // Web Frontend → API Gateway
  ['comp-2',  'comp-3'],   // API Gateway → Auth API
  ['comp-2',  'comp-5'],   // API Gateway → Products API
  ['comp-2',  'comp-8'],   // API Gateway → Orders API
  ['comp-3',  'comp-4'],   // Auth API → User DB
  ['comp-5',  'comp-6'],   // Products API → Product DB
  ['comp-5',  'comp-7'],   // Products API → Cache (Redis)
  ['comp-8',  'comp-9'],   // Orders API → Orders DB
  ['comp-8',  'comp-10'],  // Orders API → Message Queue
];

const TASKS = [
  // Auth-related (comp-3 failing — high urgency)
  { id: 'task-1',  title: 'Investigate Auth API JWT signing failures',  priority: 'Critical', component: 'comp-3', team: 'team-4' },
  { id: 'task-2',  title: 'Rotate Auth API signing certificates',        priority: 'High',     component: 'comp-3', team: 'team-4' },
  { id: 'task-3',  title: 'Add Auth API circuit breaker',                priority: 'High',     component: 'comp-2', team: 'team-1' },

  // Orders DB failing
  { id: 'task-4',  title: 'Diagnose Orders DB high-write contention',    priority: 'Critical', component: 'comp-9', team: 'team-3' },
  { id: 'task-5',  title: 'Promote Orders DB read replica to primary',   priority: 'High',     component: 'comp-9', team: 'team-5' },
  { id: 'task-6',  title: 'Implement Orders API retry logic',            priority: 'Medium',   component: 'comp-8', team: 'team-1' },

  // Cache & Products
  { id: 'task-7',  title: 'Tune Redis eviction policy for product cache', priority: 'Medium',  component: 'comp-7', team: 'team-3' },
  { id: 'task-8',  title: 'Add stale-while-revalidate to Products API',  priority: 'Low',      component: 'comp-5', team: 'team-1' },

  // Gateway & Frontend
  { id: 'task-9',  title: 'Update API Gateway rate-limit thresholds',    priority: 'Medium',   component: 'comp-2', team: 'team-5' },
  { id: 'task-10', title: 'Ship Web Frontend dark mode toggle',           priority: 'Low',      component: 'comp-1', team: 'team-2' },
  { id: 'task-11', title: 'Improve Web Frontend bundle splitting',        priority: 'Low',      component: 'comp-1', team: 'team-2' },

  // User DB & Message Queue
  { id: 'task-12', title: 'Run User DB vacuum and ANALYZE',              priority: 'Medium',   component: 'comp-4', team: 'team-3' },
  { id: 'task-13', title: 'Dead-letter queue alerting for Message Queue', priority: 'High',    component: 'comp-10',team: 'team-5' },

  // Product DB
  { id: 'task-14', title: 'Add compound indexes to Product DB',          priority: 'Medium',   component: 'comp-6', team: 'team-3' },
  { id: 'task-15', title: 'Product DB backup verification runbook',      priority: 'Low',      component: 'comp-6', team: 'team-5' },
];

// ── Main seeding function ─────────────────────────────────────

async function seed() {
  const session = driver.session({ database: 'neo4j' });

  try {
    console.log('🗑️   Clearing existing graph…');
    // Parameterized — no user input, but consistent with the project standard
    await session.run('MATCH (n) DETACH DELETE n');
    console.log('✓   Graph cleared.\n');

    // ── Create Teams ─────────────────────────────────────────
    console.log('👥  Creating 5 Teams…');
    for (const team of TEAMS) {
      await session.run(
        `CREATE (:Team { id: $id, name: $name })`,
        { id: team.id, name: team.name }  // parameterized
      );
    }
    console.log(`✓   Teams created: ${TEAMS.map((t) => t.name).join(', ')}\n`);

    // ── Create Components ────────────────────────────────────
    console.log('🧩  Creating 10 Components…');
    for (const comp of COMPONENTS) {
      await session.run(
        `CREATE (:Component { id: $id, name: $name, status: $status, description: $description })`,
        { id: comp.id, name: comp.name, status: comp.status, description: comp.description }
      );
    }
    console.log(`✓   Components created.\n`);

    // ── Create Component → Component DEPENDS_ON edges ────────
    console.log('🔗  Wiring Component dependency graph…');
    for (const [fromId, toId] of COMPONENT_DEPS) {
      await session.run(
        `MATCH (a:Component { id: $fromId }), (b:Component { id: $toId })
         CREATE (a)-[:DEPENDS_ON]->(b)`,
        { fromId, toId }  // parameterized
      );
    }
    console.log(`✓   ${COMPONENT_DEPS.length} component dependency edges created.\n`);

    // ── Create Tasks ─────────────────────────────────────────
    console.log('📋  Creating 15 Tasks with assignments and dependencies…');
    for (const task of TASKS) {
      await session.run(
        `MATCH (c:Component { id: $compId }), (t:Team { id: $teamId })
         CREATE (task:Task { id: $id, title: $title, priority: $priority })
         CREATE (task)-[:DEPENDS_ON]->(c)
         CREATE (task)-[:ASSIGNED_TO]->(t)`,
        {
          id: task.id,
          title: task.title,
          priority: task.priority,
          compId: task.component,
          teamId: task.team,
        }  // parameterized
      );
    }
    console.log(`✓   Tasks created.\n`);

    console.log('🌱  Seeding complete!');
    console.log(`    Teams: ${TEAMS.length}`);
    console.log(`    Components: ${COMPONENTS.length}`);
    console.log(`    Component deps: ${COMPONENT_DEPS.length}`);
    console.log(`    Tasks: ${TASKS.length}`);
  } catch (err) {
    console.error('❌  Seeding failed:', err.message);
    process.exit(1);
  } finally {
    // Always close the session — no connection leaks
    await session.close();
    await driver.close();
  }
}

seed();

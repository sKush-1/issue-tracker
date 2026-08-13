// ============================================================
// routes/components.js — Component REST endpoints
// ============================================================
// Registers:
//   GET   /api/components              — list all Component nodes
//   GET   /api/components/:id/impact   — blast-radius analysis
//   PATCH /api/components/:id/status   — update component health
// ============================================================

const VALID_STATUSES = ['Healthy', 'Failing'];

import { openSession } from '../db.js';

/**
 * Wraps a Neo4j session in an automatic try/finally so every
 * route handler gets clean resource management.
 *
 * @param {Function} fn  async (session, request, reply) => any
 */
async function withSession(fn, request, reply) {
  const session = openSession();
  try {
    return await fn(session, request, reply);
  } catch (err) {
    // Check for connection / auth errors → 503
    const isDbError =
      err.code === 'ServiceUnavailable' ||
      err.code === 'Neo.ClientError.Security.Unauthorized' ||
      err.code === 'Neo.TransientError.General.DatabaseUnavailable' ||
      err.name === 'Neo4jError';

    if (isDbError) {
      reply.status(503).send({
        error: 'Service Unavailable',
        message: 'The database is currently unreachable. Please try again later.',
        code: err.code ?? 'UNKNOWN',
      });
      return;
    }

    // Unexpected errors → 500
    request.log.error(err);
    reply.status(500).send({ error: 'Internal Server Error', message: err.message });
  } finally {
    // ALWAYS close the session — prevents connection leaks
    await session.close();
  }
}

export default async function componentRoutes(fastify) {
  // ----------------------------------------------------------
  // GET /api/components
  // Returns all Component nodes with their id, name, status,
  // and description properties.
  // ----------------------------------------------------------
  fastify.get('/api/components', async (request, reply) => {
    return withSession(async (session) => {
      // Parameterized query — no string concatenation
      const result = await session.run(
        `MATCH (c:Component)
         RETURN c.id AS id,
                c.name AS name,
                c.status AS status,
                c.description AS description
         ORDER BY c.name ASC`
      );

      const components = result.records.map((record) => ({
        id: record.get('id'),
        name: record.get('name'),
        status: record.get('status'),
        description: record.get('description'),
      }));

      return reply.send(components);
    }, request, reply);
  });

  // ----------------------------------------------------------
  // GET /api/components/:id/impact
  //
  // Blast-radius analysis for a given component.
  //
  // Strategy (multi-hop variable-length traversal):
  //   1. Find all downstream Components that depend (directly
  //      or transitively) on the target component via
  //      <-[:DEPENDS_ON*1..]- traversal.
  //   2. Find all Tasks that depend on ANY of those components.
  //   3. Find all Teams assigned to those Tasks.
  //   4. Return the payload grouped cleanly.
  // ----------------------------------------------------------
  fastify.get('/api/components/:id/impact', async (request, reply) => {
    return withSession(async (session) => {
      const { id } = request.params; // parameterized — NOT string-injected

      // ── Step 1: find the target component ──────────────────
      const targetResult = await session.run(
        `MATCH (target:Component { id: $id })
         RETURN target.id AS id, target.name AS name,
                target.status AS status, target.description AS description`,
        { id }
      );

      if (targetResult.records.length === 0) {
        return reply.status(404).send({
          error: 'Not Found',
          message: `Component with id "${id}" does not exist.`,
        });
      }

      const target = {
        id: targetResult.records[0].get('id'),
        name: targetResult.records[0].get('name'),
        status: targetResult.records[0].get('status'),
        description: targetResult.records[0].get('description'),
      };

      // ── Step 2: full blast-radius traversal ────────────────
      //   Variable-length path: components whose dependency
      //   chain reaches the target component.
      const impactResult = await session.run(
        `MATCH (target:Component { id: $id })

         // All downstream Components that depend on target (any depth)
         OPTIONAL MATCH (dep:Component)-[:DEPENDS_ON*1..]->(target)

         // Collect unique affected components (exclude target itself)
         WITH target, COLLECT(DISTINCT dep) AS affectedComponents

         // Tasks that depend on the target OR any affected component
         UNWIND ([target] + affectedComponents) AS comp
         OPTIONAL MATCH (t:Task)-[:DEPENDS_ON]->(comp)
         WITH affectedComponents, COLLECT(DISTINCT t) AS affectedTasks

         // Teams assigned to those tasks
         UNWIND affectedTasks AS task
         OPTIONAL MATCH (task)-[:ASSIGNED_TO]->(team:Team)

         RETURN affectedComponents,
                affectedTasks,
                COLLECT(DISTINCT team) AS affectedTeams`,
        { id }  // parameterized binding
      );

      let affectedComponents = [];
      let affectedTasks = [];
      let affectedTeams = [];

      if (impactResult.records.length > 0) {
        const record = impactResult.records[0];

        affectedComponents = (record.get('affectedComponents') || [])
          .filter(Boolean)
          .map((node) => ({
            id: node.properties.id,
            name: node.properties.name,
            status: node.properties.status,
          }));

        affectedTasks = (record.get('affectedTasks') || [])
          .filter(Boolean)
          .map((node) => ({
            id: node.properties.id,
            title: node.properties.title,
            priority: node.properties.priority,
          }));

        affectedTeams = (record.get('affectedTeams') || [])
          .filter(Boolean)
          .map((node) => ({
            id: node.properties.id,
            name: node.properties.name,
          }));
      }

      return reply.send({
        target,
        impact: {
          affectedComponents,
          affectedTasks,
          affectedTeams,
          summary: {
            componentCount: affectedComponents.length,
            taskCount: affectedTasks.length,
            teamCount: affectedTeams.length,
          },
        },
      });
    }, request, reply);
  });

  // ----------------------------------------------------------
  // PATCH /api/components/:id/status
  // Body: { status: "Healthy" | "Failing" }
  //
  // Updates the component's health status in Neo4j and returns
  // the full updated component so the UI can sync immediately.
  // ----------------------------------------------------------
  fastify.patch('/api/components/:id/status', async (request, reply) => {
    return withSession(async (session) => {
      const { id } = request.params;
      const { status } = request.body ?? {};

      // ── Input validation ──────────────────────────────────
      if (!status || !VALID_STATUSES.includes(status)) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: `"status" must be one of: ${VALID_STATUSES.join(', ')}`,
        });
      }

      // ── Parameterized Cypher update ───────────────────────
      const result = await session.run(
        `MATCH (c:Component { id: $id })
         SET c.status = $status
         RETURN c.id AS id,
                c.name AS name,
                c.status AS status,
                c.description AS description`,
        { id, status }   // parameterized — no string injection
      );

      if (result.records.length === 0) {
        return reply.status(404).send({
          error: 'Not Found',
          message: `Component with id "${id}" does not exist.`,
        });
      }

      const record = result.records[0];
      return reply.send({
        id: record.get('id'),
        name: record.get('name'),
        status: record.get('status'),
        description: record.get('description'),
      });
    }, request, reply);
  });
}

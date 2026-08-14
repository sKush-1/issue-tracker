# 🕸️ Knowledge Graph Issue Tracker

> **Dependency & Blast-Radius Analyzer** — click any microservice component and instantly see every downstream component, blocked task, and affected team across your entire system.

| Layer    | Stack                                          |
|----------|------------------------------------------------|
| Database | CognoDB (Neo4j-compatible) via `neo4j-driver`  |
| Backend  | Fastify 5 (Node.js ESM)                        |
| Frontend | React 19 + Vite + Tailwind CSS v4              |

---

## 🎯 Use Case

Modern systems are **webs of interdependent microservices**. When one component fails, the cascading effects ripple outward in ways that are invisible to a flat list of tickets.

This tracker answers the question every on-call engineer asks:

> *"Auth API is down — what else is broken, and who needs to know right now?"*

You click **Auth API**, and the graph immediately surfaces:
- Every component whose dependency chain reaches Auth API (e.g. API Gateway → Web Frontend)
- Every task blocked because those components are unhealthy
- Every team that owns those tasks — so you know exactly who to page

You can also **simulate outages** by toggling a component's status to `Failing` and watching the blast radius update in real time.

---

## 🤔 Why a Graph Database?

A traditional relational (SQL) schema for this problem would require recursive CTEs or multiple self-joins to traverse multi-hop dependency chains — and the query complexity grows quadratically with depth.

A graph database makes this **trivial**:

| Concern                          | SQL                                          | Graph (Cypher)                              |
|----------------------------------|----------------------------------------------|---------------------------------------------|
| Find all upstream dependents     | Recursive CTE, complex JOIN chain            | `(c)-[:DEPENDS_ON*1..]->(:Component)`       |
| Traverse 4 hops of dependencies  | 4 self-joins or deep recursion               | Single variable-length pattern              |
| Add a new relationship type      | Schema migration, new join table             | Just create a new edge label                |
| Query readable as a diagram      | ❌ No                                        | ✅ Pattern mirrors the actual graph         |

**Graph databases** model your infrastructure the way engineers already think about it — as nodes connected by edges. The `DEPENDS_ON` relationships between components are first-class citizens of the schema, not awkward foreign keys.

---

## 🗺️ Data Model

```
(:Team)
   ↑  ASSIGNED_TO
(:Task) ──DEPENDS_ON──▶ (:Component) ──DEPENDS_ON──▶ (:Component)
```

### Node Labels & Properties

| Label       | Properties                                                                    |
|-------------|-------------------------------------------------------------------------------|
| `Component` | `id`, `name`, `status` (`Healthy`\|`Failing`), `description`                 |
| `Task`      | `id`, `title`, `priority` (`Critical`\|`High`\|`Medium`\|`Low`)              |
| `Team`      | `id`, `name`                                                                  |

### Relationship Types

| Relationship                             | Meaning                                               |
|------------------------------------------|-------------------------------------------------------|
| `(Task)-[:DEPENDS_ON]->(Component)`      | This task is blocked if the component fails           |
| `(Component)-[:DEPENDS_ON]->(Component)` | Microservice A needs microservice B to function       |
| `(Task)-[:ASSIGNED_TO]->(Team)`          | This team owns and is responsible for the task        |

### Seeded Microservice Dependency Graph

```
Web Frontend
  └─DEPENDS_ON──▶ API Gateway
                    ├─DEPENDS_ON──▶ Auth API
                    │                └─DEPENDS_ON──▶ User DB
                    ├─DEPENDS_ON──▶ Products API
                    │                ├─DEPENDS_ON──▶ Product DB
                    │                └─DEPENDS_ON──▶ Cache (Redis)
                    └─DEPENDS_ON──▶ Orders API
                                     ├─DEPENDS_ON──▶ Orders DB
                                     └─DEPENDS_ON──▶ Message Queue
```

The seed script creates **5 Teams**, **10 Components**, and **15 Tasks** across this topology, with `Auth API` and `Orders DB` pre-set to `Failing` status.

---

## ⚙️ Setup & Run

### Prerequisites

- Node.js ≥ 20
- A **CognoDB** instance (see below)

### 1. Create a CognoDB Instance

[CognoDB](https://cognodb.com) is a hosted, Neo4j-compatible graph database.

1. Sign up at **cognodb.com** and create a new database instance.
2. From your instance dashboard, copy:
   - **Bolt URI** — looks like `bolt+s://db-xxxxxxxx.databases.cognodb.com`
   - **Password** — generated on instance creation (username is always `cognodb`)

### 2. Configure Environment

```bash
# Copy the example file into the backend directory
cp .env.example backend/.env
```

Edit `backend/.env` and fill in your values:

```dotenv
COGNODB_URI=bolt+s://db-xxxxxxxx.databases.cognodb.com
COGNODB_USER=cognodb
COGNODB_PASSWORD=your_password_here
PORT=3001
```

> **Note:** The username is always `cognodb` — this is hardcoded in the driver. Only the URI and password need to be set.

### 3. Install Dependencies

```bash
# From the project root — installs both backend and frontend
npm run install:all
```

### 4. Seed the Database

```bash
npm run seed
```

This will:
1. Wipe all existing graph data (`MATCH (n) DETACH DELETE n`)
2. Create **5 Teams** (Platform Engineering, Frontend Guild, Data Engineering, Security & Auth, DevOps & SRE)
3. Create **10 Components** wired in the microservice topology above
4. Create **9 component `DEPENDS_ON` edges**
5. Create **15 Tasks** with `DEPENDS_ON` (component) and `ASSIGNED_TO` (team) edges

Expected output:

```
🗑️   Clearing existing graph…
✓   Graph cleared.
👥  Creating 5 Teams…
✓   Teams created: Platform Engineering, Frontend Guild, …
🧩  Creating 10 Components…
✓   Components created.
🔗  Wiring Component dependency graph…
✓   9 component dependency edges created.
📋  Creating 15 Tasks with assignments and dependencies…
✓   Tasks created.
🌱  Seeding complete!
```

### 5. Run Both Servers

```bash
npm run dev
```

| Service          | URL                      |
|------------------|--------------------------|
| API Server (Fastify) | https://issue-tracker-0kuv.onrender.com |
| React Dev Server | https://issue-tracker-nine-snowy.vercel.app     |

Open **http://localhost:5173** in your browser.

---

## 📡 API Reference

### `GET /health`

Database connectivity check. Returns `503` if CognoDB is unreachable.

```json
{ "status": "ok", "database": "connected" }
```

---

### `GET /api/components`

Returns all `Component` nodes, ordered alphabetically.

```json
[
  { "id": "comp-3", "name": "Auth API", "status": "Failing", "description": "JWT issuance & OAuth2 service" },
  { "id": "comp-2", "name": "API Gateway", "status": "Healthy", "description": "Kong-based reverse proxy" }
]
```

---

### `GET /api/components/:id/impact`

**Blast-radius analysis** — the core query. Returns the full set of downstream components, blocked tasks, and affected teams for the given component.

```json
{
  "target": { "id": "comp-3", "name": "Auth API", "status": "Failing", "description": "…" },
  "impact": {
    "affectedComponents": [
      { "id": "comp-2", "name": "API Gateway", "status": "Healthy" },
      { "id": "comp-1", "name": "Web Frontend", "status": "Healthy" }
    ],
    "affectedTasks": [
      { "id": "task-1", "title": "Investigate Auth API JWT signing failures", "priority": "Critical" }
    ],
    "affectedTeams": [
      { "id": "team-4", "name": "Security & Auth" }
    ],
    "summary": { "componentCount": 2, "taskCount": 5, "teamCount": 3 }
  }
}
```

Returns `404` if the component ID doesn't exist. Returns `503` if the database is unreachable.

---

### `PATCH /api/components/:id/status`

Toggle a component between `Healthy` and `Failing` to simulate an outage.

**Request body:** `{ "status": "Failing" }`

Returns the updated component object. Returns `400` for an invalid status value.

---

### `PATCH /api/tasks/:id/priority`

Update a task's priority level.

**Request body:** `{ "priority": "Critical" }`

Valid values: `Critical`, `High`, `Medium`, `Low`. Returns the updated task object.

---

## 🔍 Key Queries Explained

### 1. List All Components

```cypher
MATCH (c:Component)
RETURN c.id AS id,
       c.name AS name,
       c.status AS status,
       c.description AS description
ORDER BY c.name ASC
```

A simple node scan. Returns every `Component` node with its properties, sorted alphabetically for the sidebar list.

---

### 2. Blast-Radius Traversal

This is the heart of the application — a single Cypher query that replaces what would be a complex recursive CTE in SQL.

```cypher
MATCH (target:Component { id: $id })

// Step 1: find all components whose dependency chain reaches
// the target — variable-length traversal, any depth
OPTIONAL MATCH (dep:Component)-[:DEPENDS_ON*1..]->(target)
WITH target, COLLECT(DISTINCT dep) AS affectedComponents

// Step 2: find all tasks blocked by the target or any
// of its upstream dependents
UNWIND ([target] + affectedComponents) AS comp
OPTIONAL MATCH (t:Task)-[:DEPENDS_ON]->(comp)
WITH affectedComponents, COLLECT(DISTINCT t) AS affectedTasks

// Step 3: find all teams assigned to those tasks
UNWIND affectedTasks AS task
OPTIONAL MATCH (task)-[:ASSIGNED_TO]->(team:Team)

RETURN affectedComponents,
       affectedTasks,
       COLLECT(DISTINCT team) AS affectedTeams
```

**Key techniques:**

| Pattern | Purpose |
|---------|---------|
| `[:DEPENDS_ON*1..]` | Variable-length traversal — follows the relationship 1 or more hops, covering the entire upstream chain |
| `(dep)-[:DEPENDS_ON*1..]->(target)` | Reversed direction — finds components that *depend on* the target, not the other way around |
| `UNWIND ([target] + affectedComponents)` | Includes the target itself so tasks directly on the failing component are surfaced |
| `COLLECT(DISTINCT ...)` | Deduplicates nodes that appear via multiple paths through the graph |

---

### 3. Update Component Status

```cypher
MATCH (c:Component { id: $id })
SET c.status = $status
RETURN c.id AS id, c.name AS name,
       c.status AS status, c.description AS description
```

Matches on the unique `id` property, updates `status` in-place, and returns the updated node in the same round-trip — no second query needed.

---

### 4. Update Task Priority

```cypher
MATCH (t:Task { id: $id })
SET t.priority = $priority
RETURN t.id AS id, t.title AS title, t.priority AS priority
```

Same pattern — match by ID, mutate the property, return the result for immediate UI sync. All parameters (`$id`, `$priority`) are bound values, never string-concatenated.

---

## 🖼️ UI Screenshots

![Blast-radius analysis panel showing Orders DB impact: 3 components, 7 tasks blocked, 4 teams affected](./ui-screenshot.png)

The left sidebar lists all 10 components with live `Healthy` / `Failing` status badges. Selecting any component fires the blast-radius query and renders the impact panel on the right, showing summary counters and expandable detail lists for dependent components, blocked tasks, and affected teams. The **Simulate Outage** button toggles the component's status live.

---

## 🏗️ Project Structure

```
bug-tracker/
├── backend/
│   ├── src/
│   │   ├── db.js                    # Neo4j driver singleton (connection pool)
│   │   ├── server.js                # Fastify entry point, CORS, health check
│   │   └── routes/
│   │       ├── components.js        # GET /api/components, GET …/:id/impact, PATCH …/:id/status
│   │       └── tasks.js             # PATCH /api/tasks/:id/priority
│   ├── seed.js                      # One-shot database seeding script
│   ├── .env.example                 # Environment variable template
│   └── package.json
├── frontend/
│   └── src/
│       ├── App.jsx                  # Root layout + state management
│       ├── hooks/useApi.js          # Data-fetching hooks
│       ├── index.css                # Design system tokens + global styles
│       └── components/
│           ├── ComponentCard.jsx    # Sidebar component row
│           ├── ImpactPanel.jsx      # Blast-radius analysis panel
│           ├── StatusBadge.jsx      # Healthy / Failing pill badge
│           ├── PriorityBadge.jsx    # Critical / High / Medium / Low badge
│           └── AlertBanner.jsx      # DB connectivity error banner
├── ui-screenshot.png
├── .env.example
└── package.json                     # Root scripts (concurrently runs both servers)
```

---

## 🔒 Security Notes

- **All Cypher queries use parameterized bindings** — `$id`, `$status`, `$priority` are bound values, never string-concatenated into query text.
- **Input validation** occurs before any database call — `status` and `priority` are checked against allowlists (`['Healthy', 'Failing']`, `['Critical', 'High', 'Medium', 'Low']`).
- **Sessions are always closed in `finally` blocks** — no connection leaks regardless of query success or failure.
- **503 responses** are returned for any DB connectivity or auth failure, with no internal error details leaked to the client.
- **`backend/.env` is git-ignored** — credentials are never committed.

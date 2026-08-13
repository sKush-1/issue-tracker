# 🕸️ Knowledge Graph Issue Tracker

A full-stack **Dependency & Blast-Radius Analyzer** built on a knowledge graph.
Visualizes microservice dependencies and surfaces which teams and tasks are blocked when a component fails.

| Layer | Stack |
|---|---|
| Database | CognoDB (Neo4j-compatible) via `neo4j-driver` |
| Backend | Fastify (Node.js ESM) |
| Frontend | React 19 + Vite 8 + Tailwind CSS v4 |

---

## 🚀 Quick Start

### 1. Configure environment

```bash
cp .env.example backend/.env
# Edit backend/.env and fill in COGNODB_URI and COGNODB_PASSWORD
```

### 2. Install all dependencies

```bash
npm run install:all
```

### 3. Seed the database

```bash
npm run seed
```

This will:
- Clear all existing graph data (`MATCH (n) DETACH DELETE n`)
- Create **5 Teams**, **10 Components** (chained microservice topology), **15 Tasks**

### 4. Run both servers concurrently

```bash
npm run dev
```

| Service | URL |
|---|---|
| Fastify API | http://localhost:3001 |
| React Dev Server | http://localhost:5173 |

---

## 📡 API Endpoints

### `GET /api/components`
Returns all `Component` nodes.

```json
[
  { "id": "comp-3", "name": "Auth API", "status": "Failing", "description": "..." },
  ...
]
```

### `GET /api/components/:id/impact`
Multi-hop Cypher traversal returning blast radius.

```json
{
  "target": { "id": "comp-3", "name": "Auth API", "status": "Failing", ... },
  "impact": {
    "affectedComponents": [...],
    "affectedTasks": [...],
    "affectedTeams": [...],
    "summary": { "componentCount": 2, "taskCount": 5, "teamCount": 3 }
  }
}
```

Returns `503 Service Unavailable` if the database is unreachable.

### `GET /health`
Database connectivity check.

---

## 🏗️ Architecture

```
bug-tracker/
├── backend/
│   ├── src/
│   │   ├── db.js              # Neo4j driver singleton
│   │   ├── server.js          # Fastify entry point
│   │   └── routes/
│   │       └── components.js  # GET /api/components, GET /api/components/:id/impact
│   └── seed.js                # Database seeding script
├── frontend/
│   └── src/
│       ├── App.jsx            # Root layout
│       ├── hooks/useApi.js    # Data-fetching hooks
│       └── components/
│           ├── ComponentCard.jsx
│           ├── ImpactPanel.jsx
│           ├── StatusBadge.jsx
│           ├── PriorityBadge.jsx
│           └── AlertBanner.jsx
├── .env.example
└── package.json               # Root scripts (concurrently)
```

---

## 🔒 Security Notes

- **All Cypher queries are parameterized** — no string concatenation.
- **Sessions are always closed in `finally` blocks** — no connection leaks.
- **503 responses** are returned for any DB connectivity failure.
- Environment variables are loaded from `backend/.env` — never committed.

---

## 🗺️ Data Model

```
(Task)-[:DEPENDS_ON]->(Component)
(Component)-[:DEPENDS_ON]->(Component)
(Task)-[:ASSIGNED_TO]->(Team)
```

### Microservice Dependency Chain (seeded)

```
Web Frontend → API Gateway → Auth API    → User DB
                           → Products API → Product DB
                                          → Cache (Redis)
                           → Orders API  → Orders DB
                                         → Message Queue
```

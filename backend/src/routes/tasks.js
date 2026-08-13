// ============================================================
// routes/tasks.js — Task REST endpoints
// ============================================================
// Registers:
//   PATCH /api/tasks/:id/priority — update a task's priority
// ============================================================

import { openSession } from '../db.js';

const VALID_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];

async function withSession(fn, request, reply) {
  const session = openSession();
  try {
    return await fn(session, request, reply);
  } catch (err) {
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

    request.log.error(err);
    reply.status(500).send({ error: 'Internal Server Error', message: err.message });
  } finally {
    await session.close();
  }
}

export default async function taskRoutes(fastify) {
  // ----------------------------------------------------------
  // PATCH /api/tasks/:id/priority
  // Body: { priority: "Critical" | "High" | "Medium" | "Low" }
  // Validates the value, writes it to Neo4j, returns the task.
  // ----------------------------------------------------------
  fastify.patch('/api/tasks/:id/priority', async (request, reply) => {
    return withSession(async (session) => {
      const { id } = request.params;
      const { priority } = request.body ?? {};

      // ── Input validation ────────────────────────────────
      if (!priority || !VALID_PRIORITIES.includes(priority)) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: `"priority" must be one of: ${VALID_PRIORITIES.join(', ')}`,
        });
      }

      // ── Parameterized Cypher update ─────────────────────
      const result = await session.run(
        `MATCH (t:Task { id: $id })
         SET t.priority = $priority
         RETURN t.id AS id, t.title AS title, t.priority AS priority`,
        { id, priority }   // parameterized — no string injection
      );

      if (result.records.length === 0) {
        return reply.status(404).send({
          error: 'Not Found',
          message: `Task with id "${id}" does not exist.`,
        });
      }

      const record = result.records[0];
      return reply.send({
        id: record.get('id'),
        title: record.get('title'),
        priority: record.get('priority'),
      });
    }, request, reply);
  });
}

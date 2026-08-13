// ============================================================
// server.js — Fastify application entry point
// ============================================================

import Fastify from 'fastify';
import cors from '@fastify/cors';
import { verifyConnectivity } from './db.js';
import componentRoutes from './routes/components.js';
import taskRoutes from './routes/tasks.js';

const PORT = Number(process.env.PORT) || 3001;
const HOST = '0.0.0.0';

const fastify = Fastify({
  logger: {
    transport: {
      target: 'pino-pretty',
      options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
    },
  },
});

// ── CORS ────────────────────────────────────────────────────
// Allow the Vite dev server (port 5173) and any local origin.
await fastify.register(cors, {
  origin: (origin, cb) => {
    // Allow requests with no origin (e.g., curl, Postman) and localhost
    if (!origin || origin.includes('localhost') || origin.includes('127.0.0.1')) {
      cb(null, true);
    } else {
      cb(new Error('Not allowed by CORS'), false);
    }
  },
  methods: ['GET', 'PATCH', 'POST', 'OPTIONS'],
});

// ── Routes ──────────────────────────────────────────────
await fastify.register(componentRoutes);
await fastify.register(taskRoutes);

// ── Health check ─────────────────────────────────────────────
fastify.get('/health', async (_req, reply) => {
  try {
    await verifyConnectivity();
    return reply.send({ status: 'ok', database: 'connected' });
  } catch {
    return reply.status(503).send({ status: 'degraded', database: 'unreachable' });
  }
});

// ── Start ────────────────────────────────────────────────────
try {
  // Verify DB connection before accepting traffic
  fastify.log.info('Verifying CognoDB connectivity…');
  await verifyConnectivity();
  fastify.log.info('CognoDB connected ✓');

  await fastify.listen({ port: PORT, host: HOST });
  fastify.log.info(`Server listening on http://localhost:${PORT}`);
} catch (err) {
  fastify.log.error(err);
  process.exit(1);
}

// ============================================================
// server.js — Fastify application entry point
// ============================================================

import Fastify from 'fastify';
import cors from '@fastify/cors';
import { verifyConnectivity } from './db.js';
import componentRoutes from './routes/components.js';
import taskRoutes from './routes/tasks.js';

const PORT = Number(process.env.PORT) || 3001;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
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
// Allowlist is built from FRONTEND_URL env var so there is no
// hardcoded port — just set FRONTEND_URL in backend/.env.
// Requests with no Origin header (curl, Postman) are also
// allowed for local development.
const ALLOWED_ORIGINS = new Set([
  FRONTEND_URL,
  FRONTEND_URL.replace('localhost', '127.0.0.1'),
]);

await fastify.register(cors, {
  origin: (origin, cb) => {
    if (!origin || ALLOWED_ORIGINS.has(origin)) {
      cb(null, true);
    } else {
      fastify.log.warn(`CORS blocked request from origin: ${origin}`);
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

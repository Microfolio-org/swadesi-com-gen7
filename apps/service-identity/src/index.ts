import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { profileRoutes } from './routes/profiles.js';
import { preferencesRoutes } from './routes/preferences.js';
import { initPrisma } from './services/prisma.js';
import { startScoreWorker } from './services/yogdan-score.js';

const PORT = Number(process.env['PORT_IDENTITY'] ?? 4003);
const HOST = process.env['HOST'] ?? '0.0.0.0';

async function main() {
  const fastify = Fastify({ logger: true });

  await fastify.register(cors, {
    origin: process.env['ALLOWED_ORIGINS']?.split(',') ?? ['http://localhost:5173'],
    credentials: true,
  });

  await fastify.register(rateLimit, { max: 100, timeWindow: '1 minute' });

  await initPrisma();

  fastify.get('/health', async () => ({ status: 'ok', service: 'service-identity', ts: Date.now() }));

  await fastify.register(profileRoutes, { prefix: '/profiles' });
  await fastify.register(preferencesRoutes, { prefix: '/preferences' });

  if (process.env['NODE_ENV'] !== 'test') {
    startScoreWorker();
  }

  try {
    await fastify.listen({ port: PORT, host: HOST });
    fastify.log.info(`service-identity running on port ${PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

main();

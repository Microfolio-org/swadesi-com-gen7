import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { mandiRoutes } from './routes/mandi.js';
import { weatherRoutes } from './routes/weather.js';
import { opportunityRoutes } from './routes/opportunities.js';
import { schemeRoutes } from './routes/schemes.js';
import { startCronJobs } from './jobs/cron.js';
import { initRedis } from './cache/redis.js';
import { initPrisma } from './services/prisma.js';

const PORT = Number(process.env['PORT_DATA'] ?? 4002);
const HOST = process.env['HOST'] ?? '0.0.0.0';

async function main() {
  const fastify = Fastify({
    logger: {
      level: process.env['NODE_ENV'] === 'production' ? 'warn' : 'info',
    },
  });

  // CORS
  await fastify.register(cors, {
    origin: process.env['ALLOWED_ORIGINS']?.split(',') ?? ['http://localhost:5173'],
    credentials: true,
  });

  // Rate limiting
  await fastify.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
  });

  // Initialize Redis and Prisma
  await initRedis();
  await initPrisma();

  // Health check
  fastify.get('/health', async () => ({ status: 'ok', service: 'service-data', ts: Date.now() }));

  // Routes
  await fastify.register(mandiRoutes, { prefix: '/mandi' });
  await fastify.register(weatherRoutes, { prefix: '/weather' });
  await fastify.register(opportunityRoutes, { prefix: '/opportunities' });
  await fastify.register(schemeRoutes, { prefix: '/schemes' });

  // Start cron jobs (AGMARKNET fetch, weather fetch, scheme deadline alerts)
  if (process.env['NODE_ENV'] !== 'test') {
    startCronJobs();
  }

  try {
    await fastify.listen({ port: PORT, host: HOST });
    fastify.log.info(`service-data running on port ${PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

main();

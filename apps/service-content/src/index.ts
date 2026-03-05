import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { storyRoutes } from './routes/stories.js';
import { knowledgeRoutes } from './routes/knowledge.js';
import { translationRoutes } from './routes/translation.js';
import { initPrisma } from './services/prisma.js';
import { initLanguageEngine } from './services/language.js';

const PORT = Number(process.env['PORT_CONTENT'] ?? 4001);
const HOST = process.env['HOST'] ?? '0.0.0.0';

async function main() {
  const fastify = Fastify({ logger: true });

  await fastify.register(cors, {
    origin: process.env['ALLOWED_ORIGINS']?.split(',') ?? ['http://localhost:5173'],
    credentials: true,
  });

  await fastify.register(rateLimit, { max: 100, timeWindow: '1 minute' });

  await initPrisma();
  initLanguageEngine();

  fastify.get('/health', async () => ({ status: 'ok', service: 'service-content', ts: Date.now() }));

  await fastify.register(storyRoutes, { prefix: '/stories' });
  await fastify.register(knowledgeRoutes, { prefix: '/knowledge' });
  await fastify.register(translationRoutes, { prefix: '/translate' });

  try {
    await fastify.listen({ port: PORT, host: HOST });
    fastify.log.info(`service-content running on port ${PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

main();

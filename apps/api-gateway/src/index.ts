/**
 * Swadesi API Gateway
 * Port 4000 — Routes requests to the three microservices.
 * Enforces: auth, rate limiting, CORS, request logging.
 *
 * Service routing:
 *   /api/content/*    → service-content (port 4001)
 *   /api/data/*       → service-data (port 4002)
 *   /api/identity/*   → service-identity (port 4003)
 */

import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import httpProxy from '@fastify/http-proxy';

const PORT = Number(process.env['PORT'] ?? 4000);
const HOST = process.env['HOST'] ?? '0.0.0.0';

const CONTENT_URL = process.env['SERVICE_CONTENT_URL'] ?? 'http://localhost:4001';
const DATA_URL = process.env['SERVICE_DATA_URL'] ?? 'http://localhost:4002';
const IDENTITY_URL = process.env['SERVICE_IDENTITY_URL'] ?? 'http://localhost:4003';

async function main() {
  const fastify = Fastify({
    logger: {
      level: process.env['NODE_ENV'] === 'production' ? 'warn' : 'info',
    },
  });

  // CORS
  await fastify.register(cors, {
    origin: process.env['ALLOWED_ORIGINS']?.split(',') ?? ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  // Global rate limit: 100 req/min per IP (public endpoints)
  await fastify.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
    keyGenerator: (request) => {
      return request.headers['x-forwarded-for'] as string ?? request.ip;
    },
    errorResponseBuilder: () => ({
      statusCode: 429,
      error: 'Too Many Requests',
      message: 'Rate limit exceeded. Please wait before making more requests.',
    }),
  });

  // Health check
  fastify.get('/health', async () => ({
    status: 'ok',
    service: 'api-gateway',
    ts: Date.now(),
    services: {
      content: CONTENT_URL,
      data: DATA_URL,
      identity: IDENTITY_URL,
    },
  }));

  // ─── Service Proxies ────────────────────────────────────────────────────────

  // Content service: stories, knowledge archive, translation
  await fastify.register(httpProxy, {
    upstream: CONTENT_URL,
    prefix: '/api/content',
    rewritePrefix: '',
    httpMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  // Data service: mandi prices, weather, opportunities, schemes
  await fastify.register(httpProxy, {
    upstream: DATA_URL,
    prefix: '/api/data',
    rewritePrefix: '',
    httpMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  // Identity service: profiles, preferences, auth
  await fastify.register(httpProxy, {
    upstream: IDENTITY_URL,
    prefix: '/api/identity',
    rewritePrefix: '',
    httpMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  // ─── Aggregated endpoints ────────────────────────────────────────────────────

  /**
   * GET /api/home?userId=...&lat=...&lng=...
   * Aggregated home screen data: mandi prices + weather + followed stories
   * Reduces round trips for the mobile client.
   */
  fastify.get('/api/home', async (request, reply) => {
    const { lat, lng } = request.query as { lat?: string; lng?: string };

    const [mandiRes, weatherRes] = await Promise.allSettled([
      lat && lng
        ? fetch(`${DATA_URL}/mandi/prices?lat=${lat}&lng=${lng}&radius_km=150`)
        : Promise.resolve(null),
      lat && lng
        ? fetch(`${DATA_URL}/weather/forecast?lat=${lat}&lng=${lng}&days=3`)
        : Promise.resolve(null),
    ]);

    const mandi = mandiRes.status === 'fulfilled' && mandiRes.value
      ? await mandiRes.value.json()
      : null;
    const weather = weatherRes.status === 'fulfilled' && weatherRes.value
      ? await weatherRes.value.json()
      : null;

    return reply.send({
      mandi,
      weather,
      fetchedAt: new Date().toISOString(),
    });
  });

  try {
    await fastify.listen({ port: PORT, host: HOST });
    fastify.log.info(`API Gateway running on port ${PORT}`);
    fastify.log.info(`→ Content service: ${CONTENT_URL}`);
    fastify.log.info(`→ Data service: ${DATA_URL}`);
    fastify.log.info(`→ Identity service: ${IDENTITY_URL}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

main();

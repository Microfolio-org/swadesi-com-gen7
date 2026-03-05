import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getPrisma } from '../services/prisma.js';
import {
  getCachedMandiPrices,
  setCachedMandiPrices,
  mandiCacheKey,
} from '../cache/redis.js';

// ─── Input Schemas ────────────────────────────────────────────────────────────

const PricesQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radius_km: z.coerce.number().min(1).max(500).default(150),
  commodity: z.string().max(100).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  state: z.string().max(100).optional(),
  district: z.string().max(100).optional(),
});

const TrendQuerySchema = z.object({
  mandi_id: z.string().max(25),
  commodity: z.string().max(100),
});

// ─── Routes ───────────────────────────────────────────────────────────────────

export const mandiRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /mandi/prices
   * Returns commodity prices at mandis near the user's location.
   * Served from Redis cache — zero database queries at peak hours.
   */
  fastify.get('/prices', async (request, reply) => {
    const query = PricesQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.status(400).send({ error: query.error.flatten() });
    }

    const { lat, lng, radius_km, commodity, date, state, district } = query.data;
    const priceDate = date ?? new Date().toISOString().split('T')[0];

    // Try cache first
    const cacheKey = mandiCacheKey(
      state ?? 'all',
      district ?? 'all',
      commodity ?? 'all',
      priceDate ?? '',
    );

    const cached = await getCachedMandiPrices(cacheKey);
    if (cached) {
      return reply.send({ data: cached, fromCache: true, priceDate, fetchedAt: new Date().toISOString() });
    }

    // Cache miss — query database
    const prisma = getPrisma();
    const where: Record<string, unknown> = { priceDate: new Date(priceDate ?? '') };

    if (state) where['state'] = state;
    if (district) where['district'] = district;
    if (commodity) where['commodity'] = { contains: commodity, mode: 'insensitive' };

    const prices = await prisma.mandiPrice.findMany({
      where,
      orderBy: [{ state: 'asc' }, { district: 'asc' }, { commodity: 'asc' }],
      take: 200,
      select: {
        id: true,
        mandiId: true,
        mandiName: true,
        district: true,
        state: true,
        lat: true,
        lng: true,
        commodity: true,
        variety: true,
        minPrice: true,
        maxPrice: true,
        modalPrice: true,
        priceDate: true,
        fetchedAt: true,
      },
    });

    // Filter by geospatial proximity if lat/lng provided
    let results = prices;
    if (lat !== undefined && lng !== undefined) {
      results = prices.filter((p) => {
        const pLat = Number(p.lat);
        const pLng = Number(p.lng);
        return haversineKm(lat, lng, pLat, pLng) <= radius_km;
      });
    }

    // Cache the result
    await setCachedMandiPrices(cacheKey, results);

    return reply.send({
      data: results,
      fromCache: false,
      fetchedAt: new Date().toISOString(),
      priceDate,
    });
  });

  /**
   * GET /mandi/prices/trend
   * Returns 30-day price trend for a specific mandi + commodity.
   */
  fastify.get('/prices/trend', async (request, reply) => {
    const query = TrendQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.status(400).send({ error: query.error.flatten() });
    }

    const { mandi_id, commodity } = query.data;

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const prisma = getPrisma();
    const trend = await prisma.mandiPrice.findMany({
      where: {
        mandiId: mandi_id,
        commodity: { contains: commodity, mode: 'insensitive' },
        priceDate: { gte: thirtyDaysAgo },
      },
      orderBy: { priceDate: 'asc' },
      select: {
        priceDate: true,
        minPrice: true,
        maxPrice: true,
        modalPrice: true,
      },
    });

    return reply.send({ data: trend, mandiId: mandi_id, commodity });
  });

  /**
   * GET /mandi/commodities
   * Returns list of unique commodities. Cached 24 hours.
   */
  fastify.get('/commodities', async (_request, reply) => {
    const cacheKey = 'mandi:commodities:list';
    const cached = await getCachedMandiPrices(cacheKey);
    if (cached) return reply.send({ data: cached });

    const prisma = getPrisma();
    const commodities = await prisma.mandiPrice.findMany({
      distinct: ['commodity'],
      select: { commodity: true },
      orderBy: { commodity: 'asc' },
    });

    const list = commodities.map((c) => c.commodity);
    await setCachedMandiPrices(cacheKey, list);

    return reply.send({ data: list });
  });

  /**
   * POST /mandi/refresh (internal — called by cron)
   * Triggers AGMARKNET data fetch.
   */
  fastify.post('/refresh', {
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    const secret = request.headers['x-internal-secret'];
    if (secret !== process.env['INTERNAL_SECRET']) {
      return reply.status(403).send({ error: 'Forbidden' });
    }

    // Import and run the AGMARKNET fetcher
    const { fetchAndStoreMandiPrices } = await import('../services/agmarknet.js');
    const result = await fetchAndStoreMandiPrices();

    return reply.send({ ok: true, result });
  });
};

// ─── Haversine Distance ───────────────────────────────────────────────────────

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

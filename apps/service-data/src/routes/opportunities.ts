import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getPrisma } from '../services/prisma.js';

const ListQuerySchema = z.object({
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  radius_km: z.coerce.number().default(50),
  type: z.enum(['salaried', 'seasonal', 'apprenticeship', 'gig', 'craft_commission', 'cooperative', 'government']).optional(),
  page: z.coerce.number().min(1).default(1),
  per_page: z.coerce.number().min(1).max(50).default(20),
});

const CreateSchema = z.object({
  type: z.enum(['salaried', 'seasonal', 'apprenticeship', 'gig', 'craft_commission', 'cooperative', 'government']),
  title: z.string().min(5).max(300),
  body: z.string().min(10),
  posterId: z.string().uuid(),
  locationName: z.string().max(200),
  lat: z.number().optional(),
  lng: z.number().optional(),
  wageMin: z.number().int().positive().optional(),
  wageMax: z.number().int().positive().optional(),
  wagePeriod: z.enum(['hour', 'day', 'week', 'month', 'task', 'season']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  skillsRequired: z.array(z.string().max(200)).default([]),
  languagesOk: z.array(z.string().max(10)).default([]),
});

export const opportunityRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /opportunities
   * Returns paginated opportunities with optional geo-filter and type filter.
   */
  fastify.get('/', async (request, reply) => {
    const query = ListQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.status(400).send({ error: query.error.flatten() });
    }

    const { lat, lng, radius_km, type, page, per_page } = query.data;
    const prisma = getPrisma();

    const where: Record<string, unknown> = {
      status: 'open',
      expiresAt: { gte: new Date() },
    };
    if (type) where['type'] = type;

    const [total, items] = await Promise.all([
      prisma.opportunity.count({ where }),
      prisma.opportunity.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * per_page,
        take: per_page,
        select: {
          id: true,
          type: true,
          title: true,
          locationName: true,
          lat: true,
          lng: true,
          wageMin: true,
          wageMax: true,
          wagePeriod: true,
          startDate: true,
          skillsRequired: true,
          languagesOk: true,
          applications: true,
          status: true,
          expiresAt: true,
          createdAt: true,
        },
      }),
    ]);

    // Apply proximity filter if lat/lng provided
    let results = items;
    if (lat !== undefined && lng !== undefined) {
      results = items.filter((item) => {
        if (!item.lat || !item.lng) return true; // Remote opportunities always shown
        return haversineKm(lat, lng, Number(item.lat), Number(item.lng)) <= radius_km;
      });
    }

    return reply.send({
      data: results,
      total,
      page,
      perPage: per_page,
      hasMore: page * per_page < total,
    });
  });

  /**
   * POST /opportunities
   * Create a new opportunity. Only requires a Yogdan profile (no company registration).
   */
  fastify.post('/', async (request, reply) => {
    const body = CreateSchema.safeParse(request.body);
    if (!body.success) {
      return reply.status(400).send({ error: body.error.flatten() });
    }

    const prisma = getPrisma();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 60); // Default 60 days

    const opportunity = await prisma.opportunity.create({
      data: {
        ...body.data,
        lat: body.data.lat ?? null,
        lng: body.data.lng ?? null,
        startDate: body.data.startDate ? new Date(body.data.startDate) : null,
        endDate: body.data.endDate ? new Date(body.data.endDate) : null,
        expiresAt,
      },
    });

    return reply.status(201).send({ data: opportunity });
  });

  /**
   * GET /opportunities/:id
   */
  fastify.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const prisma = getPrisma();

    const opportunity = await prisma.opportunity.findUnique({ where: { id } });
    if (!opportunity) return reply.status(404).send({ error: 'Not found' });

    return reply.send({ data: opportunity });
  });
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

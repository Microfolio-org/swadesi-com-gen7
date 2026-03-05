import { createHash } from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getPrisma } from '../services/prisma.js';

const CreateEntrySchema = z.object({
  title: z.string().min(5).max(300),
  body: z.string().min(50),
  category: z.enum(['craft', 'agriculture', 'medicine', 'ecology', 'architecture', 'food', 'music', 'other']),
  contributorId: z.string().uuid(),
  recordedById: z.string().uuid(),
  locationName: z.string().max(200),
  lat: z.number(),
  lng: z.number(),
  voiceUrl: z.string().url().optional(),
  mediaUrls: z.array(z.string().url()).default([]),
  languageOrigin: z.string().max(10),
  practitionersRemaining: z.number().int().positive().optional(),
});

export const knowledgeRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/', async (request, reply) => {
    const { category, page = '1', per_page = '20' } = request.query as Record<string, string>;
    const prisma = getPrisma();

    const where: Record<string, unknown> = {
      publishedAt: { not: null },
      isArchivedFromPublic: false,
    };
    if (category) where['category'] = category;

    const pageNum = parseInt(page, 10);
    const perPage = parseInt(per_page, 10);

    const [total, items] = await Promise.all([
      prisma.knowledgeEntry.count({ where }),
      prisma.knowledgeEntry.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        skip: (pageNum - 1) * perPage,
        take: perPage,
        select: {
          id: true,
          title: true,
          category: true,
          locationName: true,
          languageOrigin: true,
          practitionersRemaining: true,
          publishedAt: true,
          voiceUrl: true,
        },
      }),
    ]);

    return reply.send({ data: items, total, page: pageNum, perPage, hasMore: pageNum * perPage < total });
  });

  fastify.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const prisma = getPrisma();

    const entry = await prisma.knowledgeEntry.findUnique({
      where: { id, isArchivedFromPublic: false },
    });

    if (!entry) return reply.status(404).send({ error: 'Not found' });
    return reply.send({ data: entry });
  });

  fastify.post('/', async (request, reply) => {
    const body = CreateEntrySchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const prisma = getPrisma();
    const contentHash = createHash('sha256')
      .update(body.data.title + body.data.body, 'utf8')
      .digest('hex');

    const entry = await prisma.knowledgeEntry.create({
      data: {
        ...body.data,
        contentHash,
        publishedAt: new Date(), // Published immediately — no draft state for knowledge entries
      },
    });

    return reply.status(201).send({ data: entry });
  });

  // IMPORTANT: No DELETE route. Knowledge entries are permanent.
  // They can only be hidden from public view via archive.
  fastify.post('/:id/archive', async (request, reply) => {
    const { id } = request.params as { id: string };
    const prisma = getPrisma();

    // Archive = hide from public. Data preserved forever.
    const entry = await prisma.knowledgeEntry.update({
      where: { id },
      data: { isArchivedFromPublic: true },
    });

    return reply.send({ data: { id: entry.id, archived: true } });
  });
};

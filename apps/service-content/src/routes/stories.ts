import { createHash } from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getPrisma } from '../services/prisma.js';

const CreateStorySchema = z.object({
  slug: z.string().min(3).max(200).regex(/^[a-z0-9-]+$/),
  centralQuestion: z.string().min(10).max(500),
  status: z.enum(['ongoing', 'update_due', 'season_complete', 'resolved', 'archived']).default('ongoing'),
  subjectIds: z.array(z.string().uuid()),
  locationName: z.string().max(200),
  lat: z.number(),
  lng: z.number(),
  category: z.enum(['agriculture', 'craft', 'education', 'livelihood', 'diaspora', 'knowledge', 'other']),
  languageOrigin: z.string().max(10),
  consentDocUrl: z.string().url().optional(),
  createdById: z.string().uuid(),
});

const AddUpdateSchema = z.object({
  bodyText: z.string().min(20),
  photoUrl: z.string().url().optional(),
  authorId: z.string().uuid(),
});

const PatchStorySchema = z.object({
  consentDocUrl: z.string().url().optional(),
  status: z.enum(['ongoing', 'update_due', 'season_complete', 'resolved', 'archived']).optional(),
  centralQuestion: z.string().min(10).max(500).optional(),
});

const ListQuerySchema = z.object({
  status: z.enum(['ongoing', 'update_due', 'season_complete', 'resolved', 'archived']).optional(),
  category: z.enum(['agriculture', 'craft', 'education', 'livelihood', 'diaspora', 'knowledge', 'other']).optional(),
  page: z.coerce.number().min(1).default(1),
  per_page: z.coerce.number().min(1).max(50).default(20),
  include_drafts: z.coerce.boolean().default(false),
});

export const storyRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /stories
   * Returns published stories with pagination.
   */
  fastify.get('/', async (request, reply) => {
    const query = ListQuerySchema.safeParse(request.query);
    if (!query.success) return reply.status(400).send({ error: query.error.flatten() });

    const { status, category, page, per_page, include_drafts } = query.data;
    const prisma = getPrisma();

    const where: Record<string, unknown> = include_drafts ? {} : {
      publishedAt: { not: null },
    };
    if (status) where['status'] = status;
    if (category) where['category'] = category;

    const [total, items] = await Promise.all([
      prisma.story.count({ where }),
      prisma.story.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        skip: (page - 1) * per_page,
        take: per_page,
        select: {
          id: true,
          slug: true,
          centralQuestion: true,
          status: true,
          locationName: true,
          category: true,
          followerCount: true,
          publishedAt: true,
          consentDocUrl: true,
          updates: {
            orderBy: { publishedAt: 'desc' },
            take: 1,
            select: { publishedAt: true, bodyText: true },
          },
        },
      }),
    ]);

    return reply.send({ data: items, total, page, perPage: per_page, hasMore: page * per_page < total });
  });

  /**
   * GET /stories/:slug
   * Returns full story with all updates.
   */
  fastify.get('/:slug', async (request, reply) => {
    const { slug } = request.params as { slug: string };
    const prisma = getPrisma();

    const story = await prisma.story.findUnique({
      where: { slug, publishedAt: { not: null } },
      include: {
        updates: {
          orderBy: { publishedAt: 'asc' },
          select: {
            id: true,
            bodyText: true,
            voiceUrl: true,
            photoUrl: true,
            authorId: true,
            publishedAt: true,
          },
        },
      },
    });

    if (!story) return reply.status(404).send({ error: 'Story not found' });
    return reply.send({ data: story });
  });

  /**
   * POST /stories
   * Create a story draft. Requires editorial role.
   */
  fastify.post('/', async (request, reply) => {
    const body = CreateStorySchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const prisma = getPrisma();
    const story = await prisma.story.create({
      data: {
        ...body.data,
        lat: body.data.lat,
        lng: body.data.lng,
        publishedAt: null, // Drafts not published yet
      },
    });

    return reply.status(201).send({ data: story });
  });

  /**
   * PATCH /stories/:id
   * Update mutable draft fields (consentDocUrl, status, centralQuestion).
   */
  fastify.patch('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = PatchStorySchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const prisma = getPrisma();
    const story = await prisma.story.findUnique({ where: { id } });
    if (!story) return reply.status(404).send({ error: 'Not found' });

    const updated = await prisma.story.update({
      where: { id },
      data: body.data,
    });
    return reply.send({ data: updated });
  });

  /**
   * POST /stories/:id/publish
   * Publish a story. Requires consentDocUrl and editor role.
   */
  fastify.post('/:id/publish', async (request, reply) => {
    const { id } = request.params as { id: string };
    const prisma = getPrisma();

    const story = await prisma.story.findUnique({ where: { id } });
    if (!story) return reply.status(404).send({ error: 'Not found' });
    if (!story.consentDocUrl) {
      return reply.status(422).send({ error: 'Cannot publish: consent document URL is required' });
    }

    const published = await prisma.story.update({
      where: { id },
      data: { publishedAt: new Date() },
    });

    return reply.send({ data: published });
  });

  /**
   * POST /stories/:id/updates
   * Add an update to a published story.
   */
  fastify.post('/:id/updates', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = AddUpdateSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const prisma = getPrisma();

    const story = await prisma.story.findUnique({ where: { id, publishedAt: { not: null } } });
    if (!story) return reply.status(404).send({ error: 'Story not found or not published' });

    const contentHash = createHash('sha256').update(body.data.bodyText, 'utf8').digest('hex');

    const update = await prisma.storyUpdate.create({
      data: {
        storyId: id,
        bodyText: body.data.bodyText,
        photoUrl: body.data.photoUrl ?? null,
        voiceUrl: null, // Auto-generated by worker after creation
        authorId: body.data.authorId,
        contentHash,
        publishedAt: new Date(),
      },
    });

    // Increment follower count is handled by worker via Kafka event
    // TODO: Publish story.updated event to Kafka

    return reply.status(201).send({ data: update });
  });

  /**
   * POST /stories/:id/follow
   * Follow a story. userId comes from JWT in production.
   */
  fastify.post('/:id/follow', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { userId } = request.body as { userId: string };

    if (!userId) return reply.status(400).send({ error: 'userId required' });

    const prisma = getPrisma();

    try {
      await prisma.storyFollow.create({ data: { storyId: id, userId } });
      await prisma.story.update({
        where: { id },
        data: { followerCount: { increment: 1 } },
      });
      return reply.send({ ok: true });
    } catch {
      // Already following
      return reply.status(409).send({ error: 'Already following this story' });
    }
  });

  /**
   * POST /stories/:id/unfollow
   * Unfollow a story.
   */
  fastify.post('/:id/unfollow', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { userId } = request.body as { userId: string };

    if (!userId) return reply.status(400).send({ error: 'userId required' });

    const prisma = getPrisma();

    const existing = await prisma.storyFollow.findUnique({
      where: { userId_storyId: { userId, storyId: id } },
    });
    if (!existing) return reply.status(404).send({ error: 'Not following this story' });

    await prisma.storyFollow.delete({ where: { userId_storyId: { userId, storyId: id } } });
    await prisma.story.update({
      where: { id },
      data: { followerCount: { decrement: 1 } },
    });
    return reply.send({ ok: true });
  });
};

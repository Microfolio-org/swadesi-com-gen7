import { createHash } from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getPrisma } from '../services/prisma.js';
import { computeYogdanScore } from '../services/yogdan-score.js';

const CreateProfileSchema = z.object({
  userId: z.string().uuid(),
  displayName: z.string().min(2).max(200),
  livelihoodTitle: z.string().min(5).max(300),
  locationName: z.string().max(200),
  lat: z.number().optional(),
  lng: z.number().optional(),
  languages: z.array(z.string().max(10)).min(1),
  bioText: z.string().max(500).optional(),
  bioVoiceUrl: z.string().url().optional(),
});

const PatchProfileSchema = z.object({
  displayName: z.string().min(2).max(200).optional(),
  livelihoodTitle: z.string().min(5).max(300).optional(),
  locationName: z.string().max(200).optional(),
  languages: z.array(z.string().max(10)).min(1).optional(),
  bioText: z.string().max(500).optional(),
  bioVoiceUrl: z.string().url().optional(),
  // lat/lng deliberately excluded — cannot be set via public API
});

const AddTimelineEntrySchema = z.object({
  entryDate: z.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/), // Year, year-month, or full date
  title: z.string().min(5).max(300),
  body: z.string().min(10),
  isCurrent: z.boolean().default(false),
  isPrivate: z.boolean().default(false),
});

const AddKnowledgeTagSchema = z.object({
  tag: z.string().min(2).max(200),
  tagType: z.enum(['skill', 'knowledge', 'craft', 'language', 'other']),
  featured: z.boolean().default(false),
});

export const profileRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /profiles
   * List profiles (for discovery). Never returns lat/lng.
   */
  fastify.get('/', async (request, reply) => {
    const { q, page = '1' } = request.query as { q?: string; page?: string };
    const prisma = getPrisma();
    const pageNum = Math.max(1, parseInt(page, 10));
    const take = 20;

    const where = q ? {
      OR: [
        { displayName: { contains: q, mode: 'insensitive' as const } },
        { livelihoodTitle: { contains: q, mode: 'insensitive' as const } },
        { locationName: { contains: q, mode: 'insensitive' as const } },
      ],
    } : {};

    const [total, profiles] = await Promise.all([
      prisma.yogdanProfile.count({ where }),
      prisma.yogdanProfile.findMany({
        where,
        orderBy: { yogdanScore: 'desc' },
        skip: (pageNum - 1) * take,
        take,
        select: {
          id: true,
          userId: true,
          displayName: true,
          livelihoodTitle: true,
          locationName: true,
          languages: true,
          yogdanScore: true,
          verified: true,
          createdAt: true,
        },
      }),
    ]);

    return reply.send({ data: profiles, total, page: pageNum });
  });

  /**
   * GET /profiles/:userId
   * Returns a Yogdan profile. CRITICAL: Never returns exact lat/lng.
   */
  fastify.get('/:userId', async (request, reply) => {
    const { userId } = request.params as { userId: string };
    const prisma = getPrisma();

    const profile = await prisma.yogdanProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        displayName: true,
        livelihoodTitle: true,
        locationName: true,
        // lat and lng are intentionally OMITTED from public responses
        languages: true,
        bioText: true,
        bioVoiceUrl: true,
        yogdanScore: true,
        verified: true,
        verifiedAt: true,
        createdAt: true,
        timelineEntries: {
          where: { isPrivate: false },
          orderBy: { entryDate: 'desc' },
          select: {
            id: true,
            entryDate: true,
            title: true,
            body: true,
            isCurrent: true,
          },
        },
        knowledgeTags: {
          orderBy: [{ featured: 'desc' }, { addedBy: 'asc' }],
          select: {
            id: true,
            tag: true,
            tagType: true,
            featured: true,
            addedBy: true,
          },
        },
      },
    });

    if (!profile) return reply.status(404).send({ error: 'Profile not found' });
    return reply.send({ data: profile });
  });

  /**
   * PATCH /profiles/:profileId
   * Update mutable profile fields. lat/lng cannot be set via this endpoint.
   */
  fastify.patch('/:profileId', async (request, reply) => {
    const { profileId } = request.params as { profileId: string };
    const body = PatchProfileSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const prisma = getPrisma();
    const existing = await prisma.yogdanProfile.findUnique({ where: { id: profileId } });
    if (!existing) return reply.status(404).send({ error: 'Profile not found' });

    const updated = await prisma.yogdanProfile.update({
      where: { id: profileId },
      data: body.data,
      select: {
        id: true, displayName: true, livelihoodTitle: true, locationName: true,
        languages: true, bioText: true, bioVoiceUrl: true, yogdanScore: true,
        verified: true, updatedAt: true,
      },
    });

    return reply.send({ data: updated });
  });

  /**
   * POST /profiles
   * Create a Yogdan profile. One per user.
   */
  fastify.post('/', async (request, reply) => {
    const body = CreateProfileSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const prisma = getPrisma();

    const profile = await prisma.yogdanProfile.create({
      data: body.data,
    });

    // Log profile creation for score
    await prisma.yogdanScoreLog.create({
      data: {
        profileId: profile.id,
        action: 'profile_created',
        points: 10,
      },
    });

    return reply.status(201).send({ data: profile });
  });

  /**
   * POST /profiles/:profileId/timeline
   * Add a timeline entry.
   */
  fastify.post('/:profileId/timeline', async (request, reply) => {
    const { profileId } = request.params as { profileId: string };
    const body = AddTimelineEntrySchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const prisma = getPrisma();

    // If isCurrent, unset existing current entry first
    if (body.data.isCurrent) {
      await prisma.timelineEntry.updateMany({
        where: { profileId, isCurrent: true },
        data: { isCurrent: false },
      });
    }

    const contentHash = createHash('sha256')
      .update(body.data.title + body.data.body, 'utf8')
      .digest('hex');

    const entry = await prisma.timelineEntry.create({
      data: {
        profileId,
        entryDate: new Date(body.data.entryDate),
        title: body.data.title,
        body: body.data.body,
        isCurrent: body.data.isCurrent,
        isPrivate: body.data.isPrivate,
        contentHash,
      },
    });

    // Log for score
    await prisma.yogdanScoreLog.create({
      data: {
        profileId,
        action: 'timeline_entry_added',
        points: 15,
        metadata: { entryId: entry.id },
      },
    });

    return reply.status(201).send({ data: entry });
  });

  /**
   * POST /profiles/:profileId/tags
   * Add a knowledge tag.
   */
  fastify.post('/:profileId/tags', async (request, reply) => {
    const { profileId } = request.params as { profileId: string };
    const body = AddKnowledgeTagSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const prisma = getPrisma();

    // Max 3 featured tags
    if (body.data.featured) {
      const featuredCount = await prisma.knowledgeTag.count({
        where: { profileId, featured: true },
      });
      if (featuredCount >= 3) {
        return reply.status(422).send({ error: 'Maximum 3 featured tags allowed' });
      }
    }

    const tag = await prisma.knowledgeTag.create({
      data: {
        profileId,
        tag: body.data.tag,
        tagType: body.data.tagType,
        featured: body.data.featured,
        addedBy: 'self',
      },
    });

    await prisma.yogdanScoreLog.create({
      data: {
        profileId,
        action: 'knowledge_tag_added',
        points: 5,
        metadata: { tagId: tag.id },
      },
    });

    return reply.status(201).send({ data: tag });
  });

  /**
   * POST /profiles/:profileId/score/refresh
   * Manually refresh the Yogdan score for a profile.
   */
  fastify.post('/:profileId/score/refresh', async (request, reply) => {
    const { profileId } = request.params as { profileId: string };
    const prisma = getPrisma();

    const score = await computeYogdanScore(profileId);
    await prisma.yogdanProfile.update({
      where: { id: profileId },
      data: { yogdanScore: score },
    });

    return reply.send({ data: { yogdanScore: score } });
  });
};

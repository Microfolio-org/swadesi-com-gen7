import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getPrisma } from '../services/prisma.js';

const UpsertPreferencesSchema = z.object({
  userId: z.string().uuid(),
  preferredLang: z.string().max(10).default('hi'),
  homeLat: z.number().optional(),
  homeLng: z.number().optional(),
  homeLocationName: z.string().max(200).optional(),
  savedCrops: z.array(z.string().max(100)).default([]),
  searchRadiusKm: z.number().int().min(10).max(500).default(50),
  notificationsEnabled: z.boolean().default(true),
  fontSize: z.enum(['small', 'medium', 'large']).default('medium'),
});

export const preferencesRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/:userId', async (request, reply) => {
    const { userId } = request.params as { userId: string };
    const prisma = getPrisma();

    const prefs = await prisma.userPreferences.findUnique({ where: { userId } });
    if (!prefs) return reply.status(404).send({ error: 'Preferences not found' });
    return reply.send({ data: prefs });
  });

  fastify.put('/:userId', async (request, reply) => {
    const { userId } = request.params as { userId: string };
    const body = UpsertPreferencesSchema.safeParse({ ...request.body as Record<string, unknown>, userId });
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const prisma = getPrisma();
    const prefs = await prisma.userPreferences.upsert({
      where: { userId },
      create: body.data,
      update: body.data,
    });

    return reply.send({ data: prefs });
  });
};

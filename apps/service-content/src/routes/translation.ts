import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { SUPPORTED_LANGUAGES } from '@swadesi/types';
import { getLanguageEngine } from '../services/language.js';

const TranslateSchema = z.object({
  text: z.string().min(1).max(10_000),
  sourceLang: z.enum(SUPPORTED_LANGUAGES as [string, ...string[]]),
  targetLang: z.enum(SUPPORTED_LANGUAGES as [string, ...string[]]),
  requireHumanVerified: z.boolean().default(false),
});

export const translationRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * POST /translate
   * Translate text using IndicTrans2 with caching.
   */
  fastify.post('/', async (request, reply) => {
    const body = TranslateSchema.safeParse(request.body);
    if (!body.success) return reply.status(400).send({ error: body.error.flatten() });

    const engine = getLanguageEngine();

    try {
      const result = await engine.translate(
        {
          text: body.data.text,
          sourceLang: body.data.sourceLang as Parameters<typeof engine.translate>[0]['sourceLang'],
          targetLang: body.data.targetLang as Parameters<typeof engine.translate>[0]['targetLang'],
        },
        body.data.requireHumanVerified,
      );
      return reply.send({ data: result });
    } catch (err) {
      return reply.status(503).send({
        error: 'Translation service unavailable',
        detail: err instanceof Error ? err.message : 'Unknown error',
      });
    }
  });
};

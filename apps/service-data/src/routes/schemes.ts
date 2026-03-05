import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getPrisma } from '../services/prisma.js';

const ListQuerySchema = z.object({
  category: z.enum(['agriculture', 'education', 'health', 'livelihood', 'housing', 'women', 'tribal', 'disability', 'other']).optional(),
  state: z.string().max(100).optional(),
  page: z.coerce.number().min(1).default(1),
  per_page: z.coerce.number().min(1).max(50).default(20),
});

const MatchQuerySchema = z.object({
  occupation: z.string().optional(),
  income_annual: z.coerce.number().optional(),
  land_acres: z.coerce.number().optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  caste_category: z.enum(['SC', 'ST', 'OBC', 'General']).optional(),
  age: z.coerce.number().min(0).max(120).optional(),
  state: z.string().max(100).optional(),
  has_bank_account: z.coerce.boolean().optional(),
});

export const schemeRoutes: FastifyPluginAsync = async (fastify) => {
  /**
   * GET /schemes
   * Returns verified schemes, optionally filtered by category or state.
   * CRITICAL: Only returns schemes where humanVerified=true.
   */
  fastify.get('/', async (request, reply) => {
    const query = ListQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.status(400).send({ error: query.error.flatten() });
    }

    const { category, state, page, per_page } = query.data;
    const prisma = getPrisma();

    const where: Record<string, unknown> = {
      humanVerified: true, // CRITICAL: Never show unverified schemes
    };
    if (category) where['category'] = category;
    if (state) where['state'] = state;

    const [total, items] = await Promise.all([
      prisma.scheme.count({ where }),
      prisma.scheme.findMany({
        where,
        orderBy: [{ deadline: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * per_page,
        take: per_page,
        select: {
          id: true,
          schemeCode: true,
          plainName: true,
          ministry: true,
          state: true,
          category: true,
          benefitType: true,
          benefitAmount: true,
          deadline: true,
          applyUrl: true,
          documentsNeeded: true,
        },
      }),
    ]);

    return reply.send({
      data: items,
      total,
      page,
      perPage: per_page,
      hasMore: page * per_page < total,
    });
  });

  /**
   * GET /schemes/match
   * Returns schemes the user qualifies for based on their profile attributes.
   * Personalised eligibility matching — < 1 second response required.
   */
  fastify.get('/match', async (request, reply) => {
    const query = MatchQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.status(400).send({ error: query.error.flatten() });
    }

    const profile = query.data;
    const prisma = getPrisma();

    // Fetch all verified schemes
    const schemes = await prisma.scheme.findMany({
      where: { humanVerified: true },
      select: {
        id: true,
        schemeCode: true,
        plainName: true,
        ministry: true,
        state: true,
        category: true,
        benefitType: true,
        benefitAmount: true,
        eligibilityRules: true,
        deadline: true,
        applyUrl: true,
        documentsNeeded: true,
      },
    });

    // Match against eligibility rules
    const matched = schemes.filter((scheme) => {
      return matchesEligibility(profile, scheme.eligibilityRules as Record<string, unknown>);
    });

    return reply.send({
      data: matched,
      total: matched.length,
      matchedAt: new Date().toISOString(),
    });
  });

  /**
   * GET /schemes/:id
   * Returns full scheme details including steps to apply.
   */
  fastify.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const prisma = getPrisma();

    const scheme = await prisma.scheme.findUnique({
      where: { id, humanVerified: true }, // Never return unverified
    });

    if (!scheme) return reply.status(404).send({ error: 'Not found' });

    return reply.send({ data: scheme });
  });
};

// ─── Eligibility Matching ─────────────────────────────────────────────────────

function matchesEligibility(
  profile: Record<string, unknown>,
  rules: Record<string, unknown>,
): boolean {
  // occupation check
  if (rules['occupation'] && Array.isArray(rules['occupation'])) {
    if (profile['occupation'] && !(rules['occupation'] as string[]).includes(String(profile['occupation']))) {
      return false;
    }
  }

  // income check
  if (rules['income_max_annual'] !== undefined && profile['income_annual'] !== undefined) {
    if (Number(profile['income_annual']) > Number(rules['income_max_annual'])) return false;
  }

  // land holding check
  if (rules['land_holding_max_acres'] !== undefined && profile['land_acres'] !== undefined) {
    if (Number(profile['land_acres']) > Number(rules['land_holding_max_acres'])) return false;
  }

  // gender check
  if (rules['gender'] && rules['gender'] !== null && profile['gender']) {
    if (rules['gender'] !== profile['gender']) return false;
  }

  // caste check
  if (rules['caste_category'] && Array.isArray(rules['caste_category'])) {
    if (profile['caste_category'] && !(rules['caste_category'] as string[]).includes(String(profile['caste_category']))) {
      return false;
    }
  }

  // age check
  if (rules['age_min'] !== undefined && profile['age'] !== undefined) {
    if (Number(profile['age']) < Number(rules['age_min'])) return false;
  }
  if (rules['age_max'] !== undefined && profile['age'] !== undefined) {
    if (Number(profile['age']) > Number(rules['age_max'])) return false;
  }

  // state check
  if (rules['state'] && Array.isArray(rules['state'])) {
    if (profile['state'] && !(rules['state'] as string[]).includes(String(profile['state']))) {
      return false;
    }
  }

  // bank account check
  if (rules['bank_account_required'] === true && !profile['has_bank_account']) {
    return false;
  }

  return true;
}

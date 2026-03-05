# Swadesi — CLAUDE.md

This file is loaded automatically by Claude Code at the start of every session.
Read it completely before making any changes to the codebase.

---

## Monorepo Structure

```
swadesi/
  apps/
    web/                    # React 18 PWA (Vite 7, Tailwind CSS)
                            # Port 5173 (dev), serves at dev7.swadesi.com
    api-gateway/            # HTTP proxy gateway (port 4000)
                            # Routes /api/content → 4001, /api/data → 4002, /api/identity → 4003
    service-content/        # Content microservice (port 4001)
                            # Stories, knowledge archive, translation cache
    service-data/           # Data microservice (port 4002)
                            # Mandi prices, weather, opportunities, schemes
    service-identity/       # Identity microservice (port 4003)
                            # Yogdan profiles, preferences, score
    worker/                 # Background jobs (Kafka consumers) — TODO Phase 2
  packages/
    ui/                     # Shared UI components — TODO: extract from apps/web
    config/                 # Shared TypeScript, ESLint, Tailwind config
    db/
      content/              # Prisma schema for content_db
      data/                 # Prisma schema for data_db
      identity/             # Prisma schema for identity_db
    types/                  # Shared TypeScript types (all modules)
    language/               # Language engine (IndicTrans2 wrapper with cache)
  infrastructure/
    pgdata/                 # PostgreSQL 18 data directory (embedded-postgres)
  docs/
    build_plan.md           # Complete phased build plan
    testing_requirements_Phase_*.md  # Test specs per phase
  scripts/
    start-all.sh            # Starts all services (run this first)
```

---

## One-Command Local Dev Startup

```bash
# From repo root (/srv/src/swadesi-com-gen7-dev/swadesi/)
bash scripts/start-all.sh
```

This script:
1. Starts PostgreSQL (embedded-postgres on port 5432)
2. Verifies Redis is running (port 6379)
3. Starts service-content (port 4001)
4. Starts service-data (port 4002)
5. Starts service-identity (port 4003)
6. Starts api-gateway (port 4000)
7. Starts web dev server (port 5173)

---

## Test Commands

```bash
# All services health check
curl http://localhost:4000/health   # API gateway
curl http://localhost:4001/health   # Content service
curl http://localhost:4002/health   # Data service
curl http://localhost:4003/health   # Identity service

# Run unit tests for a specific package
pnpm --filter=@swadesi/language test
pnpm --filter=@swadesi/service-data test

# Run all tests
pnpm test

# Build the web app
pnpm --filter=@swadesi/web build

# TypeScript check (all packages)
pnpm typecheck
```

---

## How to Add a New REST Route

Each service uses Fastify. Example for service-data:

```typescript
// apps/service-data/src/routes/example.ts
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getPrisma } from '../services/prisma.js';

const QuerySchema = z.object({ id: z.string().uuid() });

export const exampleRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/:id', async (request, reply) => {
    const { id } = QuerySchema.parse(request.params);
    const prisma = getPrisma();
    const result = await prisma.someModel.findUnique({ where: { id } });
    if (!result) return reply.status(404).send({ error: 'Not found' });
    return reply.send({ data: result });
  });
};

// Register in apps/service-data/src/index.ts:
// await fastify.register(exampleRoutes, { prefix: '/example' });
```

---

## How to Add a Database Migration

Each of the three databases has its own Prisma schema:
- `packages/db/content/schema.prisma` → content_db
- `packages/db/data/schema.prisma` → data_db
- `packages/db/identity/schema.prisma` → identity_db

To add a new table or column:

```bash
# 1. Edit the relevant schema.prisma file
# 2. Create a migration (for production tracking):
export DATABASE_URL_CONTENT="postgresql://deployer@127.0.0.1:5432/content_db"
pnpm --filter=@swadesi/db-content exec prisma migrate dev --schema=schema.prisma --name add_new_table

# Or push directly to dev DB (no migration file):
pnpm --filter=@swadesi/db-content exec prisma db push --schema=schema.prisma

# 3. Regenerate the Prisma client:
pnpm --filter=@swadesi/db-content exec prisma generate --schema=schema.prisma
```

---

## How to Add a Kafka Event and Consumer

Kafka is used for async cross-service communication.
Topics follow the pattern: `{domain}.{event}` (e.g. `story.updated`, `notification.send`)

```typescript
// Publishing an event (in any service):
import { Kafka } from 'kafkajs';
const kafka = new Kafka({ clientId: 'swadesi', brokers: [process.env.KAFKA_BROKERS!] });
const producer = kafka.producer();
await producer.connect();
await producer.send({
  topic: 'story.updated',
  messages: [{ key: storyId, value: JSON.stringify({ storyId, updateId, followerCount }) }],
});

// Consuming an event (in apps/worker/):
const consumer = kafka.consumer({ groupId: 'notification-worker' });
await consumer.connect();
await consumer.subscribe({ topic: 'story.updated', fromBeginning: false });
await consumer.run({
  eachMessage: async ({ message }) => {
    const payload = JSON.parse(message.value!.toString());
    // process payload
  },
});
```

---

## Debugging Per Service

```bash
# View service logs (if started with start-all.sh)
tail -f /tmp/service-content.log
tail -f /tmp/service-data.log
tail -f /tmp/service-identity.log
tail -f /tmp/api-gateway.log
tail -f /tmp/web.log

# PostgreSQL direct query
psql -h 127.0.0.1 -p 5432 -U deployer -d content_db
psql -h 127.0.0.1 -p 5432 -U deployer -d data_db
psql -h 127.0.0.1 -p 5432 -U deployer -d identity_db

# Redis
redis-cli -h 127.0.0.1
> KEYS mandi:*        # List cached mandi prices
> TTL mandi:prices:*  # Check cache expiry

# Test specific endpoints
curl -s "http://localhost:4002/mandi/prices?state=Bihar&commodity=Wheat" | python3 -m json.tool
curl -s "http://localhost:4001/stories" | python3 -m json.tool
curl -s "http://localhost:4003/profiles/{userId}" | python3 -m json.tool
```

---

## Data Architecture Rules — Never Violate

There are three stores with different retention policies:

| Store | Contents | Never do |
|-------|----------|---------|
| **Permanent** | Yogdan profiles, Knowledge Archive entries, Story update body_text | DELETE. Only soft-archive (isArchivedFromPublic=true). SHA-256 hash must match forever. |
| **Live** | Mandi prices, Weather forecasts, Opportunities, Schemes | Don't accumulate indefinitely. Mandi prices are append-only (for trend history). Weather TTL 6hr in Redis. |
| **Activity** | Story follows, Notification logs | 90-day rolling window. Safe to clean up. |

Critical rules:
1. **Knowledge Archive entries CANNOT be deleted** via any API. Only `isArchivedFromPublic=true`.
2. **Mandi prices table is append-only**. Never UPDATE a row, only INSERT new ones.
3. **Schemes with `humanVerified=false` MUST NEVER be shown to users**. Check this in every query.
4. **Exact lat/lng MUST NEVER appear in any public profile API response**. Only district-level location.
5. **SHA-256 content_hash must be stored at creation** for all: story_updates, timeline_entries, knowledge_entries.

---

## Language Engine Integration Pattern

The language engine (`packages/language/`) wraps IndicTrans2 with a three-tier cache:

```typescript
import { LanguageEngine, createPrismaCacheStore } from '@swadesi/language';

// Initialize (done once at service startup):
const engine = new LanguageEngine({
  indicTrans2Url: process.env.INDICTRANS2_API_URL!,
  cache: createPrismaCacheStore(prismaClient),
});

// Translate any text:
const result = await engine.translate({
  text: 'Wheat price today at Sitamarhi mandi is 2100 rupees per quintal',
  sourceLang: 'en',
  targetLang: 'hi',
});
// result.fromCache — was this served from cache?
// result.humanVerified — has a human editor verified this translation?
// result.translatedText — the translated text

// For legal/scheme content, require human verification:
const schemeResult = await engine.translate(request, true /* requireHumanVerified */);
// If not human-verified, still returns machine translation but humanVerified=false
```

The translation cache is keyed by `SHA-256(source_text) + target_lang`.
Community corrections go through moderator review before replacing cached translations.

---

## Naming Conventions

**Files:**
- Services: `camelCase.ts` (e.g. `agmarknet.ts`, `weatherGuidance.ts`)
- Routes: `camelCase.ts` in `routes/` folder
- React components: `PascalCase.tsx` (e.g. `MandiWidget.tsx`)
- Pages: `PascalCase.tsx` in `pages/` folder

**Database:**
- Tables: `snake_case` (set via `@@map()` in Prisma)
- Columns: `camelCase` in Prisma, `snake_case` in actual PostgreSQL

**API Endpoints:**
- REST: `/domain/resource` (e.g. `/mandi/prices`, `/stories/:slug/updates`)
- No versioning prefix in current phase

**Environment variables:**
- `SCREAMING_SNAKE_CASE`
- Service-specific ports: `PORT_CONTENT`, `PORT_DATA`, `PORT_IDENTITY`
- Shared: `DATABASE_URL_CONTENT`, `DATABASE_URL_DATA`, `DATABASE_URL_IDENTITY`

**Kafka topics:** `domain.event` in dot notation (e.g. `story.updated`, `notification.send`)

---

## Current Build Status

| Phase | Status | Port |
|-------|--------|------|
| Phase 0: Foundation | COMPLETE | All services running |
| Phase 1: Mandi Prices | COMPLETE | service-data:4002/mandi |
| Phase 2: Living Stories | IN PROGRESS | service-content:4001/stories |
| Phase 3: Yogdan Profiles | IN PROGRESS | service-identity:4003/profiles |
| Phase 4: Jobs | NOT STARTED | service-data:4002/opportunities |
| Phase 5: Weather | NOT STARTED | service-data:4002/weather |
| Phase 6: Schemes | NOT STARTED | service-data:4002/schemes |
| Phase 7: Knowledge Archive | IN PROGRESS | service-content:4001/knowledge |
| Phase 8: Integration | NOT STARTED | — |

## 22 Supported Languages

```
hi (Hindi), bn (Bengali), te (Telugu), mr (Marathi), ta (Tamil),
gu (Gujarati), kn (Kannada), ml (Malayalam), pa (Punjabi), or (Odia),
as (Assamese), ur (Urdu — RTL), mai (Maithili), bho (Bhojpuri),
kok (Konkani), doi (Dogri), sat (Santali), mni (Manipuri),
ks (Kashmiri — RTL), ne (Nepali), si (Sinhala), en (English)
```

RTL languages: `ur`, `ks` — set `document.dir = 'rtl'` for these.

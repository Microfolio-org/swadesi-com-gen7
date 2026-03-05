import Redis from 'ioredis';

let redis: Redis;

export async function initRedis(): Promise<void> {
  redis = new Redis(process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379', {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
  });

  await redis.ping();
}

export function getRedis(): Redis {
  if (!redis) throw new Error('Redis not initialized — call initRedis() first');
  return redis;
}

// ─── Mandi Price Cache ────────────────────────────────────────────────────────

const MANDI_TTL_SECONDS = 2 * 60 * 60; // 2 hours

export function mandiCacheKey(state: string, district: string, commodity: string, date: string): string {
  return `mandi:prices:${state}:${district}:${commodity}:${date}`;
}

export async function getCachedMandiPrices(key: string): Promise<unknown | null> {
  const cached = await getRedis().get(key);
  if (!cached) return null;
  return JSON.parse(cached) as unknown;
}

export async function setCachedMandiPrices(key: string, data: unknown): Promise<void> {
  await getRedis().setex(key, MANDI_TTL_SECONDS, JSON.stringify(data));
}

// ─── Weather Cache ────────────────────────────────────────────────────────────

const WEATHER_TTL_SECONDS = 6 * 60 * 60; // 6 hours

export function weatherCacheKey(talukaCode: string, date: string): string {
  return `weather:${talukaCode}:${date}`;
}

export async function getCachedWeather(key: string): Promise<unknown | null> {
  const cached = await getRedis().get(key);
  if (!cached) return null;
  return JSON.parse(cached) as unknown;
}

export async function setCachedWeather(key: string, data: unknown): Promise<void> {
  await getRedis().setex(key, WEATHER_TTL_SECONDS, JSON.stringify(data));
}

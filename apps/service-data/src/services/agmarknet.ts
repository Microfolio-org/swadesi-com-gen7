/**
 * AGMARKNET API Integration
 * Fetches commodity prices from data.gov.in AGMARKNET endpoint.
 * Updates: 06:00, 10:00, 14:00, 18:00 IST daily.
 * Cache warming at 04:45 IST for top 50 commodity+district combinations.
 *
 * API response format (confirmed from live API):
 * - Fields: state, district, market, commodity, variety, grade, arrival_date, min_price, max_price, modal_price
 * - arrival_date format: DD/MM/YYYY (e.g. "05/03/2026")
 * - Prices are already integers
 */

import { getPrisma } from './prisma.js';
import { setCachedMandiPrices, mandiCacheKey } from '../cache/redis.js';
import { MANDI_COORDINATES } from './mandi-coordinates.js';

const AGMARKNET_BASE = 'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070';
const API_KEY = process.env['AGMARKNET_API_KEY'] ?? '';

interface AgmarknetRecord {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade?: string;
  arrival_date: string; // DD/MM/YYYY
  min_price: number;
  max_price: number;
  modal_price: number;
}

interface AgmarknetResponse {
  records: AgmarknetRecord[];
  count: number;
  total: number;
  offset: number;
  limit: number;
}

export interface FetchResult {
  inserted: number;
  skipped: number;
  errors: number;
  total: number;
  fetchedAt: string;
}

export async function fetchAndStoreMandiPrices(date?: string): Promise<FetchResult> {
  // AGMARKNET uses today's date — filter is by arrival_date
  // We fetch all records (no date filter, as API uses today by default)
  let inserted = 0;
  let skipped = 0;
  let errors = 0;
  let total = 0;
  let offset = 0;
  const limit = 500;

  const prisma = getPrisma();
  const todayStr = new Date().toISOString().split('T')[0]!;

  while (true) {
    try {
      const url = new URL(AGMARKNET_BASE);
      url.searchParams.set('api-key', API_KEY);
      url.searchParams.set('format', 'json');
      url.searchParams.set('limit', String(limit));
      url.searchParams.set('offset', String(offset));

      const response = await fetch(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(30_000),
      });

      if (!response.ok) {
        console.error(`AGMARKNET API error: ${response.status} ${response.statusText}`);
        errors++;
        break;
      }

      const data = (await response.json()) as AgmarknetResponse;
      const records = data.records ?? [];
      total = data.total ?? total;

      if (records.length === 0) break;

      // Batch insert for performance
      for (const record of records) {
        try {
          const priceDate = parseAgmarknetDate(record.arrival_date);
          if (!priceDate) { skipped++; continue; }

          const mandiId = generateMandiId(record.state, record.district, record.market);
          const coords = MANDI_COORDINATES[mandiId] ?? lookupCoordinates(record.state, record.district);

          await prisma.mandiPrice.create({
            data: {
              mandiId,
              mandiName: record.market,
              district: record.district,
              state: record.state,
              lat: coords.lat,
              lng: coords.lng,
              commodity: record.commodity,
              variety: record.variety || record.commodity,
              minPrice: Number(record.min_price) || 0,
              maxPrice: Number(record.max_price) || 0,
              modalPrice: Number(record.modal_price) || 0,
              priceDate,
              sourceRaw: record,
            },
          });
          inserted++;
        } catch (err: unknown) {
          // Skip duplicate entries (same mandi+commodity+date may come in multiple times)
          if (isUniqueViolation(err)) {
            skipped++;
          } else {
            errors++;
            if (errors <= 5) console.error('Insert error:', err);
          }
        }
      }

      console.log(`[AGMARKNET] offset=${offset} inserted=${inserted} skipped=${skipped}`);
      offset += records.length;
      if (offset >= total || records.length === 0) break;
    } catch (err) {
      console.error('[AGMARKNET] Fetch failed:', err);
      errors++;
      break;
    }
  }

  // Warm Redis cache for top commodity+district combos after insert
  if (inserted > 0) {
    await warmTopCombinations(todayStr);
  }

  const result = { inserted, skipped, errors, total, fetchedAt: new Date().toISOString() };
  console.log('[AGMARKNET] Fetch complete:', result);
  return result;
}

/**
 * Pre-warm Redis cache for top 50 commodity+district combinations.
 * Called at 04:45 IST so every common query is a cache hit by 05:00.
 */
async function warmTopCombinations(date: string): Promise<void> {
  const prisma = getPrisma();

  const topCombos = await prisma.mandiPrice.groupBy({
    by: ['state', 'district', 'commodity'],
    _count: { id: true },
    where: { priceDate: new Date(date) },
    orderBy: { _count: { id: 'desc' } },
    take: 50,
  });

  let warmed = 0;
  for (const combo of topCombos) {
    const prices = await prisma.mandiPrice.findMany({
      where: {
        state: combo.state,
        district: combo.district,
        commodity: combo.commodity,
        priceDate: new Date(date),
      },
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
        modalPrice: true,
        minPrice: true,
        maxPrice: true,
        priceDate: true,
        fetchedAt: true,
      },
    });

    const key = mandiCacheKey(combo.state, combo.district, combo.commodity, date);
    await setCachedMandiPrices(key, prices);
    warmed++;
  }

  console.log(`[AGMARKNET] Warmed ${warmed} Redis cache keys`);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Parse AGMARKNET date format DD/MM/YYYY → Date
 */
export function parseAgmarknetDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const parts = dateStr.split('/');
  if (parts.length !== 3) return null;
  const [day, month, year] = parts;
  const iso = `${year}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}`;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}

export function generateMandiId(state: string, district: string, market: string): string {
  return `${state.slice(0, 3)}_${district.slice(0, 6)}_${market.slice(0, 10)}`
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

function isUniqueViolation(err: unknown): boolean {
  if (err && typeof err === 'object' && 'code' in err) {
    return (err as { code: string }).code === 'P2002';
  }
  return false;
}

/**
 * Fallback coordinate lookup by state/district centroid.
 * Used when exact mandi coordinates are not in MANDI_COORDINATES map.
 */
function lookupCoordinates(state: string, district: string): { lat: number; lng: number } {
  const key = `${state.toLowerCase()}_${district.toLowerCase()}`;
  return DISTRICT_CENTROIDS[key] ?? DISTRICT_CENTROIDS[state.toLowerCase()] ?? { lat: 0, lng: 0 };
}

// Approximate centroids for major states (fallback when mandi not in coordinate map)
const DISTRICT_CENTROIDS: Record<string, { lat: number; lng: number }> = {
  rajasthan: { lat: 27.02, lng: 74.22 },
  maharashtra: { lat: 19.75, lng: 75.71 },
  uttar_pradesh: { lat: 26.84, lng: 80.94 },
  'uttar pradesh': { lat: 26.84, lng: 80.94 },
  madhya_pradesh: { lat: 22.97, lng: 78.65 },
  'madhya pradesh': { lat: 22.97, lng: 78.65 },
  punjab: { lat: 31.14, lng: 75.34 },
  haryana: { lat: 29.05, lng: 76.45 },
  gujarat: { lat: 22.25, lng: 71.19 },
  karnataka: { lat: 15.31, lng: 75.71 },
  andhra_pradesh: { lat: 15.91, lng: 79.74 },
  'andhra pradesh': { lat: 15.91, lng: 79.74 },
  telangana: { lat: 17.36, lng: 78.47 },
  bihar: { lat: 25.09, lng: 85.31 },
  west_bengal: { lat: 22.98, lng: 87.85 },
  'west bengal': { lat: 22.98, lng: 87.85 },
  tamil_nadu: { lat: 11.12, lng: 78.65 },
  'tamil nadu': { lat: 11.12, lng: 78.65 },
  assam: { lat: 26.20, lng: 92.93 },
  odisha: { lat: 20.94, lng: 84.80 },
  kerala: { lat: 10.85, lng: 76.27 },
  jharkhand: { lat: 23.61, lng: 85.27 },
  chhattisgarh: { lat: 21.27, lng: 81.86 },
  uttarakhand: { lat: 30.06, lng: 79.55 },
  himachal_pradesh: { lat: 31.10, lng: 77.17 },
  'himachal pradesh': { lat: 31.10, lng: 77.17 },
};

import { LanguageEngine, createPrismaCacheStore } from '@swadesi/language';
import { getPrisma } from './prisma.js';

let engine: LanguageEngine;

export function initLanguageEngine(): void {
  const prisma = getPrisma();
  const cache = createPrismaCacheStore(prisma as Parameters<typeof createPrismaCacheStore>[0]);

  engine = new LanguageEngine({
    indicTrans2Url: process.env['INDICTRANS2_API_URL'] ?? 'http://localhost:5000',
    cache,
    timeoutMs: 10_000,
  });
}

export function getLanguageEngine(): LanguageEngine {
  if (!engine) throw new Error('Language engine not initialized');
  return engine;
}

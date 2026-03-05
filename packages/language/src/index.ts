import { createHash } from 'crypto';
import type { LanguageCode, TranslationRequest, TranslationResult } from '@swadesi/types';
import { SUPPORTED_LANGUAGES } from '@swadesi/types';

export { SUPPORTED_LANGUAGES } from '@swadesi/types';
export type { LanguageCode, TranslationRequest, TranslationResult } from '@swadesi/types';

// ─── Types ────────────────────────────────────────────────────────────────────

interface TranslationCacheEntry {
  translatedText: string;
  humanVerified: boolean;
  qualityScore: number;
}

interface IndicTrans2Response {
  translations: Array<{
    generated_text: string;
  }>;
}

// ─── Cache Interface ──────────────────────────────────────────────────────────
// Injected so the language engine works in both service and edge contexts.

export interface TranslationCacheStore {
  get(contentHash: string, targetLang: string): Promise<TranslationCacheEntry | null>;
  set(contentHash: string, sourceLang: string, targetLang: string, entry: TranslationCacheEntry, text: string): Promise<void>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function hashContent(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

// ─── Language Engine ─────────────────────────────────────────────────────────

export interface LanguageEngineConfig {
  indicTrans2Url: string;
  cache?: TranslationCacheStore;
  timeoutMs?: number;
}

export class LanguageEngine {
  private config: Required<LanguageEngineConfig>;

  constructor(config: LanguageEngineConfig) {
    this.config = {
      ...config,
      timeoutMs: config.timeoutMs ?? 10_000,
      cache: config.cache ?? new NullCacheStore(),
    };
  }

  /**
   * Translate text using IndicTrans2.
   * Tier A: Check translation cache first.
   * If not cached, call IndicTrans2 API and cache the result.
   *
   * For legal/scheme content, only returns translations where humanVerified=true.
   * If no human-verified translation exists, falls back to machine translation with a flag.
   */
  async translate(request: TranslationRequest, requireHumanVerified = false): Promise<TranslationResult> {
    if (!SUPPORTED_LANGUAGES.includes(request.targetLang)) {
      throw new Error(`Unsupported target language: ${request.targetLang}`);
    }

    if (!request.text || request.text.trim().length === 0) {
      return {
        translatedText: '',
        sourceLang: request.sourceLang,
        targetLang: request.targetLang,
        fromCache: false,
        humanVerified: false,
        qualityScore: 0,
      };
    }

    const contentHash = hashContent(request.text);
    const cached = await this.config.cache.get(contentHash, request.targetLang);

    if (cached) {
      if (requireHumanVerified && !cached.humanVerified) {
        // Falls through to machine translation but flags it
        return {
          translatedText: cached.translatedText,
          sourceLang: request.sourceLang,
          targetLang: request.targetLang,
          fromCache: true,
          humanVerified: false,
          qualityScore: cached.qualityScore,
        };
      }
      return {
        translatedText: cached.translatedText,
        sourceLang: request.sourceLang,
        targetLang: request.targetLang,
        fromCache: true,
        humanVerified: cached.humanVerified,
        qualityScore: cached.qualityScore,
      };
    }

    // Not in cache — call IndicTrans2
    const translatedText = await this.callIndicTrans2(request);

    const entry: TranslationCacheEntry = {
      translatedText,
      humanVerified: false,
      qualityScore: 0.7, // Default machine translation quality score
    };

    await this.config.cache.set(contentHash, request.sourceLang, request.targetLang, entry, request.text);

    return {
      translatedText,
      sourceLang: request.sourceLang,
      targetLang: request.targetLang,
      fromCache: false,
      humanVerified: false,
      qualityScore: 0.7,
    };
  }

  private async callIndicTrans2(request: TranslationRequest): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(`${this.config.indicTrans2Url}/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentences: [request.text],
          src_lang: request.sourceLang,
          tgt_lang: request.targetLang,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`IndicTrans2 API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as IndicTrans2Response;
      const translation = data.translations[0]?.generated_text;

      if (!translation) {
        throw new Error('IndicTrans2 returned empty translation');
      }

      return translation;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Submit a community correction to an existing translation.
   * The correction is not applied immediately — it goes through moderator review.
   */
  async submitCommunityCorrection(
    originalText: string,
    sourceLang: LanguageCode,
    targetLang: LanguageCode,
    correctedText: string,
    _submittedByUserId: string,
  ): Promise<{ contentHash: string; pending: true }> {
    const contentHash = hashContent(originalText);
    // In a real system, this would insert into a community_corrections table
    // for moderator review. For now, we return the hash for tracking.
    return { contentHash, pending: true };
  }
}

// ─── Null Cache Store (no-op for environments without DB) ────────────────────

class NullCacheStore implements TranslationCacheStore {
  async get(): Promise<null> {
    return null;
  }
  async set(): Promise<void> {
    // no-op
  }
}

// ─── Prisma Cache Store (production) ─────────────────────────────────────────

export function createPrismaCacheStore(
  prisma: {
    translationCache: {
      findUnique: (args: unknown) => Promise<TranslationCacheEntry | null>;
      upsert: (args: unknown) => Promise<unknown>;
    };
  },
): TranslationCacheStore {
  return {
    async get(contentHash: string, targetLang: string): Promise<TranslationCacheEntry | null> {
      const result = await prisma.translationCache.findUnique({
        where: { contentHash_targetLang: { contentHash, targetLang } },
        select: { translatedText: true, humanVerified: true, qualityScore: true },
      });
      return result;
    },

    async set(
      contentHash: string,
      sourceLang: string,
      targetLang: string,
      entry: TranslationCacheEntry,
      text: string,
    ): Promise<void> {
      await prisma.translationCache.upsert({
        where: { contentHash_targetLang: { contentHash, targetLang } },
        create: {
          contentHash,
          sourceLang,
          targetLang,
          translatedText: entry.translatedText,
          humanVerified: entry.humanVerified,
          qualityScore: entry.qualityScore,
        },
        update: {
          translatedText: entry.translatedText,
          qualityScore: entry.qualityScore,
        },
      });
    },
  };
}

// ─── Singleton factory for services ──────────────────────────────────────────

let _instance: LanguageEngine | null = null;

export function getLanguageEngine(config?: LanguageEngineConfig): LanguageEngine {
  if (!_instance) {
    if (!config) {
      throw new Error('LanguageEngine must be initialized with config on first call');
    }
    _instance = new LanguageEngine(config);
  }
  return _instance;
}

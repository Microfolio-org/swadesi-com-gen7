/**
 * Swadesi API Client
 * Centralized fetch wrapper for all API calls.
 */

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: response.statusText }));
    throw new ApiError(response.status, (error as { message: string }).message ?? 'Request failed');
  }

  return response.json() as Promise<T>;
}

// ─── Mandi Prices ─────────────────────────────────────────────────────────────

export interface MandiPricesParams {
  lat?: number;
  lng?: number;
  radius_km?: number;
  commodity?: string;
  date?: string;
  state?: string;
  district?: string;
}

export const mandiApi = {
  getPrices: (params: MandiPricesParams) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
    return apiFetch<{ data: unknown[]; fromCache: boolean; priceDate: string; fetchedAt: string }>(`/data/mandi/prices?${qs}`);
  },
  getTrend: (mandiId: string, commodity: string) =>
    apiFetch<{ data: unknown[] }>(`/data/mandi/prices/trend?mandi_id=${mandiId}&commodity=${encodeURIComponent(commodity)}`),
  getCommodities: () =>
    apiFetch<{ data: string[] }>(`/data/mandi/commodities`),
};

// ─── Stories ─────────────────────────────────────────────────────────────────

export const storiesApi = {
  list: (params: { status?: string; category?: string; page?: number } = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
    return apiFetch<{ data: unknown[]; total: number; hasMore: boolean }>(`/content/stories?${qs}`);
  },
  get: (slug: string) =>
    apiFetch<{ data: unknown }>(`/content/stories/${slug}`),
  create: (data: Record<string, unknown>) =>
    apiFetch<{ data: unknown }>(`/content/stories`, { method: 'POST', body: JSON.stringify(data) }),
  patch: (id: string, data: Record<string, unknown>) =>
    apiFetch<{ data: unknown }>(`/content/stories/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  publish: (id: string) =>
    apiFetch<{ data: unknown }>(`/content/stories/${id}/publish`, { method: 'POST' }),
  addUpdate: (id: string, data: { bodyText: string; photoUrl?: string; authorId: string }) =>
    apiFetch<{ data: unknown }>(`/content/stories/${id}/updates`, { method: 'POST', body: JSON.stringify(data) }),
  follow: (storyId: string, userId: string) =>
    apiFetch<{ ok: boolean }>(`/content/stories/${storyId}/follow`, { method: 'POST', body: JSON.stringify({ userId }) }),
  unfollow: (storyId: string, userId: string) =>
    apiFetch<{ ok: boolean }>(`/content/stories/${storyId}/unfollow`, { method: 'POST', body: JSON.stringify({ userId }) }),
};

// ─── Weather ─────────────────────────────────────────────────────────────────

export const weatherApi = {
  getForecast: (lat: number, lng: number, days = 7) =>
    apiFetch<{ data: unknown[] }>(`/data/weather/forecast?lat=${lat}&lng=${lng}&days=${days}`),
};

// ─── Schemes ─────────────────────────────────────────────────────────────────

export const schemesApi = {
  list: (params: { category?: string; state?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
    return apiFetch<{ data: unknown[] }>(`/data/schemes?${qs}`);
  },
  match: (profile: Record<string, unknown>) => {
    const qs = new URLSearchParams(Object.entries(profile).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
    return apiFetch<{ data: unknown[] }>(`/data/schemes/match?${qs}`);
  },
};

// ─── Profiles ─────────────────────────────────────────────────────────────────

export const profilesApi = {
  list: (params: { q?: string; page?: number } = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
    return apiFetch<{ data: unknown[]; total: number }>(`/identity/profiles?${qs}`);
  },
  get: (userId: string) =>
    apiFetch<{ data: unknown }>(`/identity/profiles/${userId}`),
  create: (data: Record<string, unknown>) =>
    apiFetch<{ data: unknown }>(`/identity/profiles`, { method: 'POST', body: JSON.stringify(data) }),
  patch: (profileId: string, data: Record<string, unknown>) =>
    apiFetch<{ data: unknown }>(`/identity/profiles/${profileId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  addTimeline: (profileId: string, data: Record<string, unknown>) =>
    apiFetch<{ data: unknown }>(`/identity/profiles/${profileId}/timeline`, { method: 'POST', body: JSON.stringify(data) }),
  addTag: (profileId: string, data: Record<string, unknown>) =>
    apiFetch<{ data: unknown }>(`/identity/profiles/${profileId}/tags`, { method: 'POST', body: JSON.stringify(data) }),
  refreshScore: (profileId: string) =>
    apiFetch<{ data: { yogdanScore: number } }>(`/identity/profiles/${profileId}/score/refresh`, { method: 'POST' }),
  getPreferences: (userId: string) =>
    apiFetch<{ data: unknown }>(`/identity/preferences/${userId}`),
  savePreferences: (userId: string, data: Record<string, unknown>) =>
    apiFetch<{ data: unknown }>(`/identity/preferences/${userId}`, { method: 'PUT', body: JSON.stringify(data) }),
};

// ─── Translation ──────────────────────────────────────────────────────────────

export const translationApi = {
  translate: (text: string, sourceLang: string, targetLang: string) =>
    apiFetch<{ data: { translatedText: string } }>(`/content/translate`, {
      method: 'POST',
      body: JSON.stringify({ text, sourceLang, targetLang }),
    }),
};

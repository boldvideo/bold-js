import type { AIAccessTokenResult, GetAIAccessToken } from './types';

export interface AccessTokenManager {
  getToken(options?: { forceRefresh?: boolean }): Promise<string>;
  invalidate(failedToken?: string): void;
  clear(): void;
}

interface CachedToken {
  token: string;
  refreshAtMs: number | null;
}

const MAX_REFRESH_LEAD_MS = 60_000;

function normalizeTokenString(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new TypeError('getAccessToken must return a non-empty token string or { token }');
  }
  const trimmed = raw.trim().replace(/^Bearer\s+/i, '').trim();
  if (!trimmed) {
    throw new TypeError('getAccessToken must return a non-empty token string or { token }');
  }
  return trimmed;
}

function parseExpiresAtMs(
  result: Exclude<AIAccessTokenResult, string>,
  fetchedAtMs: number,
): number | null {
  const rawExpiry = result.expiresAt ?? result.expires_at;
  if (rawExpiry instanceof Date) {
    const ms = rawExpiry.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof rawExpiry === 'number' && Number.isFinite(rawExpiry)) {
    // Treat values below 1e12 as Unix seconds, larger values as Unix milliseconds.
    return rawExpiry < 1e12 ? rawExpiry * 1000 : rawExpiry;
  }
  if (typeof rawExpiry === 'string' && rawExpiry.trim()) {
    const ms = Date.parse(rawExpiry);
    return Number.isFinite(ms) ? ms : null;
  }

  const rawExpiresIn = result.expiresIn ?? result.expires_in;
  if (typeof rawExpiresIn === 'number' && Number.isFinite(rawExpiresIn)) {
    return fetchedAtMs + rawExpiresIn * 1000;
  }

  return null;
}

function normalizeResult(result: AIAccessTokenResult, fetchedAtMs: number): CachedToken {
  if (typeof result === 'string') {
    return { token: normalizeTokenString(result), refreshAtMs: null };
  }
  if (!result || typeof result !== 'object') {
    throw new TypeError('getAccessToken must return a non-empty token string or { token }');
  }

  const token = normalizeTokenString(result.token);
  const expiresAtMs = parseExpiresAtMs(result, fetchedAtMs);
  if (expiresAtMs === null) {
    return { token, refreshAtMs: null };
  }

  const ttlMs = expiresAtMs - fetchedAtMs;
  if (ttlMs <= 0) {
    return { token, refreshAtMs: 0 };
  }

  const leadMs = Math.min(MAX_REFRESH_LEAD_MS, Math.floor(ttlMs * 0.25));
  return { token, refreshAtMs: expiresAtMs - leadMs };
}

/**
 * In-memory cache + single-flight refresh coordinator for short-lived signed
 * AI access tokens (`bat_...`).
 */
export function createAccessTokenManager(
  getAccessToken: GetAIAccessToken,
): AccessTokenManager {
  let cached: CachedToken | null = null;
  let inflight: { generation: number; promise: Promise<string> } | null = null;
  let generation = 0;

  async function fetchFresh(): Promise<string> {
    const fetchGeneration = generation;
    const promise = (async () => {
      const fetchedAtMs = Date.now();
      const raw = await getAccessToken();
      const normalized = normalizeResult(raw, fetchedAtMs);
      // Only cache if no clear() or newer invalidation superseded this fetch.
      if (generation === fetchGeneration) {
        cached = normalized;
      }
      return normalized.token;
    })();

    const entry = { generation: fetchGeneration, promise };
    inflight = entry;

    try {
      return await promise;
    } finally {
      if (inflight === entry) {
        inflight = null;
      }
    }
  }

  return {
    async getToken(options?: { forceRefresh?: boolean }): Promise<string> {
      const forceRefresh = options?.forceRefresh === true;

      if (!forceRefresh && cached) {
        if (cached.refreshAtMs === null || Date.now() < cached.refreshAtMs) {
          return cached.token;
        }
      }

      if (forceRefresh) {
        cached = null;
        generation += 1;
        return fetchFresh();
      }

      if (inflight && inflight.generation === generation) {
        return inflight.promise;
      }

      return fetchFresh();
    },

    invalidate(failedToken?: string): void {
      if (failedToken === undefined || cached?.token === failedToken) {
        cached = null;
        generation += 1;
      }
    },

    clear(): void {
      cached = null;
      inflight = null;
      generation += 1;
    },
  };
}

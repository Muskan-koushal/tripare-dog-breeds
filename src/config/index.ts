import { API_BASE_URL, SYNC_STALE_MINUTES } from '@env';

const staleMinutes = Number(SYNC_STALE_MINUTES);

export const config = {
  apiBaseUrl: API_BASE_URL || 'https://dogapi.dog/api/v2',
  /** Cached data older than this is refreshed automatically. */
  syncStaleMs: (Number.isFinite(staleMinutes) && staleMinutes > 0 ? staleMinutes : 60) * 60_000,
  /** The API defaults to 30/page (10 pages); 48 gives the 6 pages the brief describes. */
  pageSize: 48,
  maxConcurrentPages: 3,
  requestTimeoutMs: 15_000,
  maxRetries: 4,
  searchDebounceMs: 250,
} as const;

/** Size bands derived from the average adult weight (kg) of males and females. */
export const SIZE_THRESHOLDS_KG = { small: 10, medium: 25, large: 45 } as const;

import { config } from '../config';
import { backoffDelay, sleep } from '../utils/backoff';

export class HttpError extends Error {
  constructor(public readonly status: number, url: string) {
    super(`HTTP ${status} for ${url}`);
    this.name = 'HttpError';
  }
}

/** Network failures, timeouts, 429 and 5xx are worth retrying; other 4xx are not. */
export function isRetryable(error: unknown): boolean {
  if (error instanceof HttpError) {
    return error.status === 429 || error.status >= 500;
  }
  return true;
}

export interface FetchOptions {
  retries?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
}

export async function fetchJson(path: string, opts: FetchOptions = {}): Promise<unknown> {
  const {
    retries = config.maxRetries,
    timeoutMs = config.requestTimeoutMs,
    fetchImpl = fetch,
    sleepImpl = sleep,
  } = opts;
  const url = path.startsWith('http') ? path : `${config.apiBaseUrl}${path}`;

  let attempt = 0;
  for (;;) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new HttpError(res.status, url);
      }
      const json: unknown = await res.json();
      return json;
    } catch (error) {
      if (attempt >= retries || !isRetryable(error)) {
        throw error;
      }
      await sleepImpl(backoffDelay(attempt));
      attempt += 1;
    } finally {
      clearTimeout(timer);
    }
  }
}

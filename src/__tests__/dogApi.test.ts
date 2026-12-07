import { fetchJson, HttpError } from '../apiService/client';
import { fetchAllBreeds } from '../apiService/dogApi';

const breed = (id: string) => ({ id, attributes: { name: `Dog ${id}` } });

const page = (n: number, last: number, ids: string[]) => ({
  data: ids.map(breed),
  meta: { pagination: { current: n, last, records: 6 } },
});

function jsonResponse(body: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

const noSleep = () => Promise.resolve();

describe('fetchJson', () => {
  it('retries retryable failures with backoff, then succeeds', async () => {
    const fetchImpl = jest
      .fn()
      .mockRejectedValueOnce(new TypeError('Network request failed'))
      .mockResolvedValueOnce(jsonResponse({}, 503))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));
    const sleepImpl = jest.fn(noSleep);
    await expect(fetchJson('/x', { fetchImpl, sleepImpl, retries: 3 })).resolves.toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(sleepImpl).toHaveBeenCalledTimes(2);
  });

  it('does not retry a 404', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(jsonResponse({}, 404));
    await expect(fetchJson('/x', { fetchImpl, sleepImpl: noSleep })).rejects.toBeInstanceOf(HttpError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe('fetchAllBreeds', () => {
  it('fetches page 1, then the remaining pages, and merges by id', async () => {
    const fetchImpl = jest.fn((url: string) => {
      const n = Number(/page\[number\]=(\d+)/.exec(url)?.[1]);
      // Page 2 repeats "b" to prove de-duplication across page boundaries.
      const pages: Record<number, string[]> = { 1: ['a', 'b'], 2: ['b', 'c'], 3: ['d'] };
      return Promise.resolve(jsonResponse(page(n, 3, pages[n] ?? [])));
    });
    const res = await fetchAllBreeds({ fetchImpl: fetchImpl as typeof fetch, sleepImpl: noSleep });
    expect(res.breeds.map(b => b.id).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(res.failedPages).toEqual([]);
    expect(fetchImpl.mock.calls[0][0]).toContain('page[size]=48');
  });

  it('keeps the pages that worked and reports the ones that failed', async () => {
    const fetchImpl = jest.fn((url: string) => {
      const n = Number(/page\[number\]=(\d+)/.exec(url)?.[1]);
      if (n === 2) {
        return Promise.resolve(jsonResponse({}, 500));
      }
      return Promise.resolve(jsonResponse(page(n, 3, [`p${n}`])));
    });
    const res = await fetchAllBreeds({
      fetchImpl: fetchImpl as typeof fetch,
      sleepImpl: noSleep,
      retries: 1,
    });
    expect(res.breeds.map(b => b.id).sort()).toEqual(['p1', 'p3']);
    expect(res.failedPages).toEqual([2]);
    expect(res.totalPages).toBe(3);
  });
});

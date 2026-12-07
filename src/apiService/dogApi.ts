import { config } from '../config';
import type { Breed, Group } from '../models/breed';
import { mapWithConcurrency } from '../utils/backoff';
import { fetchJson, type FetchOptions } from './client';
import { dataArray, parseBreed, parseGroup, parsePageMeta } from './guards';

const breedsPagePath = (page: number) =>
  `/breeds?page[number]=${page}&page[size]=${config.pageSize}`;

function parseBreeds(json: unknown): { breeds: Breed[]; invalid: number } {
  const raw = dataArray(json);
  const breeds = raw.map(parseBreed).filter((b): b is Breed => b !== null);
  return { breeds, invalid: raw.length - breeds.length };
}

export async function fetchGroups(opts?: FetchOptions): Promise<Group[]> {
  const json = await fetchJson('/groups', opts);
  return dataArray(json)
    .map(parseGroup)
    .filter((g): g is Group => g !== null);
}

export async function fetchBreed(id: string, opts?: FetchOptions): Promise<Breed | null> {
  const json = await fetchJson(`/breeds/${encodeURIComponent(id)}`, opts);
  return parseBreed(json && typeof json === 'object' && 'data' in json ? json.data : null);
}

export interface AllBreedsResult {
  breeds: Breed[];
  /** Page numbers that still failed after retries. */
  failedPages: number[];
  totalPages: number;
  expectedRecords: number | null;
  invalidRecords: number;
}

/**
 * Fetches page 1 to learn how many pages exist, then the rest in parallel
 * (bounded). Each page retries on its own, so one bad page does not discard
 * the others: the caller merges what arrived and reports the gap.
 */
export async function fetchAllBreeds(opts?: FetchOptions): Promise<AllBreedsResult> {
  const first = await fetchJson(breedsPagePath(1), opts);
  const meta = parsePageMeta(first);
  const firstParsed = parseBreeds(first);

  const rest = Array.from({ length: Math.max(0, meta.last - 1) }, (_, i) => i + 2);
  const results = await mapWithConcurrency(rest, config.maxConcurrentPages, async page => {
    try {
      return { page, ...parseBreeds(await fetchJson(breedsPagePath(page), opts)) };
    } catch {
      return { page, breeds: null, invalid: 0 };
    }
  });

  // Merge by id so an item repeated across page boundaries appears once.
  const byId = new Map<string, Breed>();
  let invalidRecords = firstParsed.invalid;
  const failedPages: number[] = [];
  for (const b of firstParsed.breeds) {
    byId.set(b.id, b);
  }
  for (const r of results) {
    if (r.breeds === null) {
      failedPages.push(r.page);
      continue;
    }
    invalidRecords += r.invalid;
    for (const b of r.breeds) {
      byId.set(b.id, b);
    }
  }

  return {
    breeds: [...byId.values()],
    failedPages,
    totalPages: meta.last,
    expectedRecords: meta.records,
    invalidRecords,
  };
}

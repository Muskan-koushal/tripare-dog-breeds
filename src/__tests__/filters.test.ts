import { parseBreed } from '../apiService/guards';
import {
  deriveSizeBand,
  formatRelativeTime,
  shortGroupName,
} from '../helper/derive';
import type { Breed } from '../models/breed';
import { matchesFilters } from '../redux/selectors';
import { initialFilters } from '../redux/slices';
import { backoffDelay, mapWithConcurrency } from '../utils/backoff';

function make(attrs: Record<string, unknown>, groupId = 'herding'): Breed {
  const b = parseBreed({
    id: String(attrs.name),
    attributes: attrs,
    relationships: { group: { data: { id: groupId } } },
  });
  if (!b) {
    throw new Error('fixture failed to parse');
  }
  return b;
}

const collie = make({
  name: 'Border Collie',
  male_weight: { min: 14, max: 25 },
  female_weight: { min: 12, max: 20 },
  coat: { type: 'double', length: 'medium' },
  traits: { good_with_children: 4, good_with_dogs: 4, good_with_strangers: 3 },
});
const laekenois = make({
  name: 'Belgian Laekenois',
  other_names: ['Belgian Shepherd Laekenois'],
  male_weight: { min: 25, max: 29 },
  female_weight: { min: 25, max: 29 },
  hypoallergenic: false,
});

describe('matchesFilters', () => {
  it('matches search on other names', () => {
    expect(matchesFilters(laekenois, initialFilters, 'shep')).toBe(true);
    expect(matchesFilters(collie, initialFilters, 'shep')).toBe(false);
  });

  it('combines group, size, coat and trait minimums', () => {
    const f = { ...initialFilters, groupIds: ['herding'], sizes: ['medium' as const], minKids: 4 };
    expect(matchesFilters(collie, f, '')).toBe(true);
    expect(matchesFilters(collie, { ...f, minStrangers: 4 }, '')).toBe(false);
    expect(matchesFilters(collie, { ...f, coats: ['long'] }, '')).toBe(false);
    expect(matchesFilters(laekenois, f, '')).toBe(false); // large
  });

  it('excludes breeds without trait data when a minimum is set', () => {
    expect(matchesFilters(laekenois, { ...initialFilters, minKids: 1 }, '')).toBe(false);
  });

  it('hypoallergenic only', () => {
    expect(matchesFilters(collie, { ...initialFilters, hypoallergenicOnly: true }, '')).toBe(false);
  });
});

describe('helpers', () => {
  it('size bands use documented thresholds', () => {
    expect(deriveSizeBand(9.9)).toBe('small');
    expect(deriveSizeBand(10)).toBe('medium');
    expect(deriveSizeBand(25)).toBe('medium');
    expect(deriveSizeBand(30)).toBe('large');
    expect(deriveSizeBand(60)).toBe('giant');
    expect(deriveSizeBand(null)).toBeNull();
  });

  it('formats relative time', () => {
    const now = 10_000_000;
    expect(formatRelativeTime(now - 10_000, now)).toBe('just now');
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5 min ago');
    expect(formatRelativeTime(now - 2 * 3_600_000, now)).toBe('2h ago');
  });

  it('shortens group names', () => {
    expect(shortGroupName('Herding Group')).toBe('Herding');
    expect(shortGroupName('Miscellaneous Class')).toBe('Miscellaneous');
    expect(shortGroupName('Foundation Stock Service')).toBe('Foundation Stock Service');
  });

  it('backoff grows exponentially and is capped', () => {
    const mid = () => 0.5;
    expect(backoffDelay(0, 500, 8000, mid)).toBe(375);
    expect(backoffDelay(3, 500, 8000, mid)).toBe(3000);
    expect(backoffDelay(10, 500, 8000, mid)).toBe(6000);
  });

  it('mapWithConcurrency keeps order and respects the limit', async () => {
    let inFlight = 0;
    let peak = 0;
    const out = await mapWithConcurrency([1, 2, 3, 4, 5], 2, async n => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise<void>(r => setTimeout(r, 5));
      inFlight--;
      return n * 10;
    });
    expect(out).toEqual([10, 20, 30, 40, 50]);
    expect(peak).toBe(2);
  });
});

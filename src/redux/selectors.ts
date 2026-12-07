import { createSelector } from '@reduxjs/toolkit';
import type { Breed, Group } from '../models/breed';
import { breedsAdapter, groupsAdapter, initialFilters, type FiltersState } from './slices';
import type { RootState } from './store';

export const breedSelectors = breedsAdapter.getSelectors((s: RootState) => s.breeds);
export const groupSelectors = groupsAdapter.getSelectors((s: RootState) => s.groups);

export const selectFilters = (s: RootState) => s.filters;

/**
 * The 7 core AKC groups alphabetically, then Miscellaneous Class and the
 * Foundation Stock Service (breeds not yet fully recognised) at the end.
 */
const TRAILING_GROUPS = ['miscellaneous class', 'foundation stock service'];
export function groupRank(g: Group): number {
  const i = TRAILING_GROUPS.indexOf(g.name.toLowerCase());
  return i === -1 ? 0 : i + 1;
}
export const selectOrderedGroups = createSelector([groupSelectors.selectAll], groups =>
  [...groups].sort((a, b) => groupRank(a) - groupRank(b) || a.name.localeCompare(b.name)),
);
export const selectSync = (s: RootState) => s.sync;

export function matchesFilters(b: Breed, f: FiltersState, query: string): boolean {
  if (query && !b.searchKey.includes(query)) {
    return false;
  }
  if (f.groupIds.length && (!b.groupId || !f.groupIds.includes(b.groupId))) {
    return false;
  }
  if (f.sizes.length && (!b.sizeBand || !f.sizes.includes(b.sizeBand))) {
    return false;
  }
  if (f.coats.length && !f.coats.includes(b.coatFilter)) {
    return false;
  }
  if (f.hypoallergenicOnly && !b.hypoallergenic) {
    return false;
  }
  const s = b.traits?.scores;
  if (f.minKids && (s?.good_with_children ?? 0) < f.minKids) {
    return false;
  }
  if (f.minDogs && (s?.good_with_dogs ?? 0) < f.minDogs) {
    return false;
  }
  if (f.minStrangers && (s?.good_with_strangers ?? 0) < f.minStrangers) {
    return false;
  }
  return true;
}

/** Number of active filters, not counting the search text. */
export const selectActiveFilterCount = createSelector([selectFilters], f => {
  let n = f.groupIds.length + f.sizes.length + f.coats.length;
  n += f.hypoallergenicOnly ? 1 : 0;
  n += [f.minKids, f.minDogs, f.minStrangers].filter(v => v > initialFilters.minKids).length;
  return n;
});

export type ListItem =
  | { type: 'header'; key: string; title: string; count: number }
  | { type: 'breed'; key: string; breed: Breed; column: 0 | 1 };

const OTHER = { id: '__other', name: 'Other' };

/**
 * Filters with a debounced query passed in (not the raw store query), then
 * groups by breed group into one flat list of headers + rows for FlashList.
 */
export const makeSelectListItems = () =>
  createSelector(
    [
      breedSelectors.selectAll,
      selectOrderedGroups,
      selectFilters,
      (_s: RootState, query: string) => query.trim().toLowerCase(),
    ],
    (breeds, groups, filters, query) => {
      const matched = breeds.filter(b => matchesFilters(b, filters, query));
      const byGroup = new Map<string, Breed[]>();
      const known = new Set(groups.map(g => g.id));
      for (const b of matched) {
        const gid = b.groupId && known.has(b.groupId) ? b.groupId : OTHER.id;
        const list = byGroup.get(gid);
        if (list) {
          list.push(b);
        } else {
          byGroup.set(gid, [b]);
        }
      }
      const items: ListItem[] = [];
      const stickyHeaderIndices: number[] = [];
      const ordered: Group[] = [...groups, OTHER];
      for (const g of ordered) {
        const list = byGroup.get(g.id);
        if (!list?.length) {
          continue;
        }
        stickyHeaderIndices.push(items.length);
        items.push({ type: 'header', key: `h-${g.id}`, title: g.name, count: list.length });
        list.forEach((b, i) => {
          items.push({ type: 'breed', key: b.id, breed: b, column: i % 2 === 0 ? 0 : 1 });
        });
      }
      return { items, stickyHeaderIndices, total: matched.length, groupCount: byGroup.size };
    },
  );

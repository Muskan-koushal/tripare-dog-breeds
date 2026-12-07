# Technical Decisions

## State management: Redux Toolkit

We used Redux Toolkit (`@reduxjs/toolkit` + `react-redux`) instead of Zustand, Jotai, or Context + Reducer.

With 283 breeds that can be updated either in bulk during a 6-page sync or one at a time when opening a detail screen, having `createEntityAdapter` out of the box makes normalized storage and partial updates (`upsertMany`, `upsertOne`, `selectById`) straightforward. On top of that, `createSelector` memoizes the combined search, multi-select filter, and group-header flattening (`makeSelectListItems`) without needing extra glue code.

One important adjustment in `src/redux/store.ts`: we disabled RTK's dev-only `immutableCheck` and `serializableCheck` middleware. Walking 283 nested breed objects on every action slowed down development builds noticeably.

## Local persistence: `@op-engineering/op-sqlite`

We picked `@op-engineering/op-sqlite` over `AsyncStorage` and WatermelonDB.

`AsyncStorage` stores one key-value string per entry, which would mean serializing and rewriting all 283 records every time a single breed refreshes from `/breeds/:id`. SQLite lets us update one row (`saveBreed`) in place and wrap full syncs (`saveSync`) in an atomic transaction. WatermelonDB is overkill for three simple tables (`breeds`, `groups`, `sync_meta`) and adds decorator/model boilerplate we don't need.

## API layer: custom `fetch` client + `unknown` type guards

Rather than pulling in React Query or SWR—which are designed around per-query/per-screen caches—we wrote a small custom layer (`src/apiService/client.ts`, `dogApi.ts`, `guards.ts`). That gives us direct control over dataset-level pagination: fetch page 1 to read `meta.pagination.last`, fan out pages `2..last` with bounded concurrency (`3`), retry each page on its own with equal-jitter backoff, deduplicate across page boundaries, and keep partial successes if one page fails.

All API JSON enters as `unknown` and is validated with strict type guards (`no any`, enforced by `tsconfig.json` and `.eslintrc.js`). Checking the live Dog API v2 responses turned up several quirks that the parser handles explicitly:

- The API defaults to 30 items per page (10 pages) unless `page[size]=48` is passed.
- `"wire"` is stored under `coat.type`, not `coat.length`, and some breeds have `coat.length === "hairless"`. `deriveCoatFilter()` checks `coat.type === 'wire'` first, then maps `short`, `medium`, `long`, `hairless`, or `unknown`.
- At least one breed omits `coat` and one omits `traits`, and image arrays vary from 1 to 10 items. Missing fields stay `null` and render `"Unknown"` or fallback UI instead of throwing.
- Some `male_weight` / `female_weight` / `life` ranges have missing bounds or swapped `min`/`max`, which `asRange()` normalizes.
- `attribution.author` occasionally contains `"Photo by ..."` prefixes or MediaWiki markup like `[[User talk:...|talk]]`, which `cleanAuthor()` strips.
- `other_names` sometimes duplicates entries or repeats the breed's own name; `cleanOtherNames()` filters those out case-insensitively.

## List performance and payload richness per row

At 283 records, the total row count is small, so **the real performance bottleneck is payload richness per row, not row count**. Every `Breed` carries nested `traits` (10 numeric scores, `exerciseMinutes`, temperament array), `coat`, `origin`, `otherNames`, `recognizedBy`, and up to 10 images with 4 URLs and attribution objects each. Passing all of that raw work into list cells or filtering over nested fields on every keystroke would drop frames during fast flings.

To keep the list at 60fps:

1. **Compute derived fields once at parse time:** `avgWeightKg`, `sizeBand` (using `<10`, `10–25`, `25–45`, `>45` kg from `SIZE_THRESHOLDS_KG`), `coatFilter`, and `searchKey` are derived in `parseBreed()` before data ever hits Redux or SQLite. Filtering at runtime is just flat comparisons.
2. **Use `FlashList` with two item types:** `BreedListScreen` flattens group headers and 2-column breed rows into one list (`@shopify/flash-list`), using `overrideItemLayout` (`span = 2` for headers) and `getItemType` so headers and cards recycle cleanly without `SectionList` overhead.
3. **Keep list cards minimal:** `BreedCard` (`src/components/BreedRow.tsx`) is wrapped in `React.memo`, receives primitive `width`, `column`, and `matchedAlias` props plus a stable `openBreed` callback, and memoizes its single metadata line (`breedMeta`).
4. **Disable image timers/fades in list mode:** Grid cards pass `lightweight` to `BreedImage` (`src/components/BreedImage.tsx`), skipping shimmer timers, fade animations, and `onLoad` state updates so recycled cells don't schedule JS timers or UI animations mid-fling.

## Image caching and variant strategy

Each breed has up to 10 images with `thumb`, `medium`, `large`, and `url` (original). Caching every variant of every photo would blow past mobile storage and memory budgets, so:

- Grid cards request `pickVariant(cardWidth, 150, pixelRatio)`—typically `medium` on ~2x screens and `large` on ~3x screens—and `prefetchListImages()` warms the first image of all 283 breeds in the background after a sync.
- The detail hero, gallery pager, and fullscreen modal upgrade to `original` on demand, prefetching only `index ± 1` in `GalleryTab`.
- When offline, `fallbackChain()` falls back from `original -> large -> medium -> thumb` so cached smaller variants still display.
- On Android, `MainApplication.kt` caps Fresco at 24 MB / 96 decoded bitmaps in memory (up from Fresco's default 25% of heap), 4 MB encoded memory, `DownsampleMode.ALWAYS` with 2 decode threads (`resizeMultiplier={1.5}` in JS), and a 120 MB LRU disk cache.

## Background sync UI

Sync state (`hydrated`, `status`, `isOnline`, `lastSyncedAt`, `error`) is tracked in `syncSlice` and persisted in `sync_meta`. In commit `9e54254`, we removed the persistent sync status bar from the list and details screens so background syncs stay unobtrusive and only user-triggered pull-to-refresh displays a loading spinner. If the app opens for the first time with an empty cache and no connection, `BreedListScreen` shows an offline empty state with a retry button.

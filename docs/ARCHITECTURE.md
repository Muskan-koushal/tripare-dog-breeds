# Architecture

DogApp is an offline-first React Native (0.88.1) and TypeScript client for the [Dog API v2](https://dogapi.dog/docs/api-v2). The main goal of the architecture is to keep the app usable with no network after the first sync, handle partial page failures without corrupting local state, and keep scrolling smooth even though each breed record carries a fairly large nested payload.

## Data flow (`API -> Cache -> UI`)

```mermaid
flowchart LR
  API["Dog API v2\n/groups, /breeds?page[size]=48, /breeds/:id"] --> Client["API Client & Type Guards\n(client.ts, dogApi.ts, guards.ts)"]
  Client --> Sync["Sync Thunks\n(syncBreeds, refreshBreed)"]
  Sync --> SQLite[("SQLite via op-sqlite\ndog-breeds.sqlite")]
  Sync --> Store["Redux Toolkit Store\n(breeds, groups, filters, sync)"]
  SQLite -->|"hydrateFromDb() on launch"| Store
  Sync -->|"prefetchListImages()"| ImageCache["Native Image Cache\n(Fresco / iOS URLCache)"]
  Store -->|"makeSelectListItems"| UI["Screens & FlashList\n(List, Filters, Details)"]
  ImageCache -->|"fallbackChain()"| UI
```

On startup, `useOfflineSync` (`src/hooks/index.ts`) reads the cached rows out of SQLite first (`hydrateFromDb`). The animated splash screen stays up until hydration finishes so the first frame the user sees is the populated breed list rather than an empty spinner. Once hydrated, the app runs a background sync if the device is online and the cache is older than `SYNC_STALE_MINUTES` (60 minutes by default). It also re-syncs when `NetInfo` detects an offline-to-online transition, when `AppState` becomes `active`, or when the user pulls to refresh.

## Networking and validation

- `src/apiService/client.ts` wraps `fetch` with a 15-second `AbortController` timeout and equal-jitter exponential backoff (`500 ms` base, `8_000 ms` cap, up to `4` retries). Timeouts, network errors, HTTP `429`, and `5xx` responses are retried; other `4xx` errors fail immediately.
- `src/apiService/dogApi.ts` fetches `/groups` and `/breeds`. Because the API defaults to 30 records per page (10 pages), we pass `page[size]=48` to fetch 6 pages, reading `meta.pagination.last` from page 1 instead of hardcoding the count. Pages `2..last` run in parallel with a concurrency limit of `3`, each retrying independently. Results are merged into a `Map` by breed ID so duplicates across page boundaries are collapsed, while any pages that still fail are returned in `failedPages`.
- `src/apiService/guards.ts` treats every API response as `unknown` (no `any` anywhere). It validates shapes, swaps reversed weight/height ranges, clamps numeric trait scores to `1–5`, cleans up MediaWiki markup and `"Photo by"` prefixes in image attribution, deduplicates `other_names`, and computes derived filter keys (`avgWeightKg`, `sizeBand`, `coatFilter`, `searchKey`) once at parse time.
- Opening a breed on `BreedDetailsScreen` dispatches `refreshBreed(id)` in the background to pull fresh data from `/breeds/:id` if online.

## SQLite schema (`src/services/db.ts`)

We store the local cache in `dog-breeds.sqlite` using `@op-engineering/op-sqlite`:

```sql
CREATE TABLE IF NOT EXISTS breeds (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  group_id TEXT,
  payload TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_breeds_group ON breeds(group_id);

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT
);
```

`sync_meta` holds `last_synced_at`, `last_error`, and `schema_version` (currently `'2'`). If `SCHEMA_VERSION` changes in a future build, `initDb` clears the cache tables and resets `last_synced_at` so the next sync rebuilds everything cleanly.

`saveSync()` wraps all inserts and updates in a single transaction so readers never see a half-updated cache. Breeds that disappeared from the API are deleted (`DELETE FROM breeds WHERE id NOT IN (...)`) only when `failedPages.length === 0`. If page 3 of 6 fails, the other 5 pages are saved while existing cached rows from page 3 remain intact.

## State and selectors (`src/redux/`)

- `breedsSlice` and `groupsSlice` use `createEntityAdapter` sorted alphabetically by `name`, keeping normalized `{ ids, entities }` maps for O(1) lookups by ID.
- `filtersSlice` tracks the search query, multi-select `groupIds`, `sizes`, `coats`, `hypoallergenicOnly`, and minimum thresholds for `minKids`, `minDogs`, and `minStrangers`.
- `syncSlice` tracks `hydrated`, `status`, `isOnline`, `lastSyncedAt`, and `error`. The `syncBreeds` thunk uses a `condition` callback to skip duplicate, offline, or non-stale syncs unless `{ force: true }` is passed or the store has no breeds.
- `makeSelectListItems` (`src/redux/selectors.ts`) filters breeds against a 250 ms debounced query and the active filters, orders groups (the 7 core AKC groups alphabetically, followed by `Miscellaneous Class`, `Foundation Stock Service`, and `Other`), and emits a flat `ListItem[]` array with `stickyHeaderIndices` for `FlashList`.

## Image handling and native limits

Each API image comes in four sizes: `thumb` (200px square), `medium` (600px long side, >=386px short side), `large` (1200px long side, >=900px short side), and `url` (the original upload).

- `pickVariant()` (`src/helper/imageVariant.ts`) picks the lightest variant whose short edge covers the view's pixel dimensions (`widthDp` / `heightDp * pixelRatio`) so cards stay sharp without pulling multi-megabyte originals.
- `fallbackChain()` orders `[chosenVariant, ...smallerVariants]` so `BreedImage` steps down automatically when offline if only a smaller cached variant is available, and retries the best variant once `isOnline` turns back to `true`.
- `prefetchListImages()` (`src/services/imagePrefetch.ts`) prefetches the first photo of each breed at the exact card variant after sync (concurrency `4`). In `GalleryTab`, adjacent photos (`index ± 1`) are prefetched at `original` quality for smooth swiping.
- On Android, `MainApplication.kt` configures Fresco explicitly: 24 MB / 96-entry decoded bitmap memory cache, 4 MB encoded memory cache, `DownsampleMode.ALWAYS` with 2 decode threads (paired with `resizeMultiplier={1.5}` in JS), and a 120 MB LRU disk cache (`breed_images`) that shrinks to 60 MB / 20 MB when device storage is low.

## Navigation and error boundaries

`RootNavigator` (`src/navigation/RootNavigator.tsx`) defines a typed native stack (`BreedList`, `BreedDetails`, and the `Filters` modal) via `RootStackParamList` and global `ReactNavigation.RootParamList` augmentation.

`react-error-boundary` wraps the root app, each of the three screens individually, and each tab inside `BreedDetailsScreen` (`OverviewTab`, `TraitsTab`, `GalleryTab`), so an unexpected render or data error in one tab does not take down the rest of the screen.

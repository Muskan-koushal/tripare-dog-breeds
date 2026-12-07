# Tripare Dog Breeds (`DogApp`)

An offline-first React Native + TypeScript app for browsing and filtering all 283 dog breeds from the [Dog API v2](https://dogapi.dog/docs/api-v2).

## Quick start

Prerequisites: Node `>= 22.11.0`, Watchman, Xcode / CocoaPods (for iOS), and Android Studio / JDK 17 + Android SDK (for Android).

```sh
npm install
cp .env.example .env
```

Start Metro, then run on iOS or Android:

```sh
npm start
# in a second terminal:
npm run ios
# or
npm run android
```

Environment variables (`.env.example`):

- `API_BASE_URL` — Dog API v2 base URL (`https://dogapi.dog/api/v2`, no key required)
- `SYNC_STALE_MINUTES` — background re-sync threshold in minutes (`60`)

## Architecture overview

The app follows an offline-first `API -> Cache -> UI` flow backed by SQLite (`@op-engineering/op-sqlite`), Redux Toolkit, and `@shopify/flash-list`. On launch, `useOfflineSync` hydrates breeds, groups, and sync metadata from `dog-breeds.sqlite` before dismissing the splash screen, so cached breeds are interactive right away without waiting for the network.

When online and the cache is older than `SYNC_STALE_MINUTES`—or when `NetInfo` sees connectivity return, `AppState` becomes active, or the user pulls to refresh—`syncBreeds` fetches `/groups` and all `/breeds` pages (`page[size]=48` for 6 pages, concurrency `3`, per-page exponential backoff with jitter). Every payload is validated through `unknown` type guards in `src/apiService/guards.ts`, which normalize messy fields and compute derived filter attributes (`sizeBand`, `coatFilter`, `searchKey`) once at parse time.

Complete syncs update SQLite in a single transaction and prune deleted breeds; partial page failures still save whichever pages succeeded without dropping previously cached rows, and trigger background prefetching of list card images matched to the device's pixel density.

```mermaid
flowchart LR
  API["Dog API v2\n/groups & /breeds?page[size]=48"] -->|"Jittered backoff\n(concurrency 3)"| Guards["Type Guards & Derive\n(unknown -> Breed/Group)"]
  Guards -->|"Single transaction\n(saveSync)"| DB[("SQLite (op-sqlite)\ndog-breeds.sqlite")]
  Guards -->|"Normalized entities"| Redux["Redux Toolkit\n(EntityAdapter + Selectors)"]
  DB -->|"hydrateFromDb()"| Redux
  Redux -->|"Memoized ListItem[]\n(250ms debounce)"| UI["FlashList Grid\nFilters · Details Tabs"]
```

More detail in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Key technical decisions

- **State management (Redux Toolkit):** `createEntityAdapter` gives us O(1) breed lookups for details and clean partial upserts (`upsertMany` / `upsertOne`), while `createSelector` memoizes multi-criteria filtering and group flattening. Dev-only deep tree checks (`immutableCheck`, `serializableCheck`) are disabled so 283 rich objects don't slow dev builds.
- **Database (`@op-engineering/op-sqlite`):** SQLite supports atomic multi-table transactions and single-row updates (`saveBreed` on detail refresh) without rewriting a single giant JSON blob like `AsyncStorage`.
- **Offline sync & resilient pagination:** Custom `fetchJson` + `fetchAllBreeds` fetches page 1 to read `meta.pagination.last`, fans out remaining pages with bounded concurrency, retries each page independently, deduplicates by ID across page boundaries, and only prunes missing breeds when all pages succeed.
- **Payload richness vs. list performance:** Because each breed carries nested traits, coat, origin, and up to 10 images, filter keys are pre-computed during parsing, `BreedCard` is memoized, and list images run in `lightweight` mode (no per-cell shimmer timers or fade animations during flings).
- **Image caching:** `pickVariant()` picks the smallest variant whose short edge covers the view (`thumb`, `medium`, `large`, `original`), `fallbackChain()` steps down when offline, and `MainApplication.kt` caps Fresco at 24 MB decoded bitmaps and 120 MB LRU disk cache.

Full rationale and trade-offs are in [docs/DECISIONS.md](docs/DECISIONS.md).

## Performance report

Measured from a production Android bundle (`npx react-native bundle --platform android --dev false`) and Hermes compiler (`hermesc -emit-binary -O`):

- Minified JS bundle: **1,590,728 bytes** (1.52 MiB, 976 modules)
- Hermes bytecode: **2,324,451 bytes** (2.22 MiB)
- App code (`src/`): **123.5 KiB** pre-minification (3.1% of sourcemap sources)

| Top source contributors | Pre-minification | Share |
|---|---|---|
| `react-native` | 2,175.3 KiB | 55.4% |
| `@react-navigation/*` | 376.2 KiB | 9.5% |
| `react-native-svg` | 279.1 KiB | 7.1% |
| `@shopify/flash-list` | 218.4 KiB | 5.6% |
| `@reduxjs/toolkit` + `immer` + `react-redux` | 173.5 KiB | 4.4% |
| `src/` (app code) | 123.5 KiB | 3.1% |

Runtime profiling captures (React Profiler, Android Studio Memory Profiler while scrolling 283 breeds, and Perf Monitor FPS) have not been captured yet; see [docs/PERFORMANCE.md](docs/PERFORMANCE.md) for the exact steps and target paths under `docs/screenshots/`.

## Screenshots

Once captured on a simulator or device, save screenshots to `docs/screenshots/`:

- `docs/screenshots/breed-list-light.png` — Breed list (light mode)
- `docs/screenshots/breed-list-dark.png` — Breed list (dark mode)
- `docs/screenshots/filters-applied.png` — Filters modal & active results
- `docs/screenshots/details-traits.png` — Breed details with visual trait scales
- `docs/screenshots/details-gallery.png` — Swipeable gallery with author/license attribution
- `docs/screenshots/offline-empty.png` — First-launch offline retry state

## Tests & checks

```sh
npm test           # Jest unit tests (30 tests across 4 suites)
npx tsc --noEmit   # TypeScript strict check
npm run lint       # ESLint
```

## Repo layout

```text
breed-Explorer/
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DECISIONS.md
│   ├── PERFORMANCE.md
│   └── PLAN.md
├── src/
│   ├── __tests__/
│   ├── apiService/
│   ├── components/
│   ├── config/
│   ├── helper/
│   ├── hooks/
│   ├── models/
│   ├── navigation/
│   ├── redux/
│   ├── screens/
│   ├── services/
│   ├── theme/
│   └── utils/
├── .env.example
├── package.json
└── README.md
```

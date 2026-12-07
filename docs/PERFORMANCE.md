# Performance & Bundle Analysis

## Bundle size

Measured by generating a production Android JS bundle with Metro and compiling it with the project's `hermesc` binary (`-emit-binary -O`):

```sh
npx react-native bundle --platform android --dev false --entry-file index.js \
  --bundle-output /tmp/index.android.bundle --sourcemap-output /tmp/index.android.bundle.map
./node_modules/hermes-compiler/hermesc/osx-bin/hermesc -emit-binary -O \
  -out /tmp/index.android.bundle.hbc /tmp/index.android.bundle
```

- Minified JS bundle (`index.android.bundle`): **1,590,728 bytes** (1.52 MiB) across 976 modules
- Compiled Hermes bytecode (`index.android.bundle.hbc`): **2,324,451 bytes** (2.22 MiB)

### Source breakdown from the Metro sourcemap (`3,929.3 KiB` pre-minification)

| Package / Area | Pre-minification Size | Share |
|---|---|---|
| `react-native` | 2,175.3 KiB | 55.4% |
| `@react-navigation/*` | 376.2 KiB | 9.5% |
| `react-native-svg` | 279.1 KiB | 7.1% |
| `@shopify/flash-list` | 218.4 KiB | 5.6% |
| `@reduxjs/toolkit` + `immer` + `react-redux` | 173.5 KiB | 4.4% |
| `@react-native/virtualized-lists` | 154.4 KiB | 3.9% |
| `src/` (app code) | 123.5 KiB | 3.1% |
| `react-native-screens` | 115.7 KiB | 2.9% |
| `regenerator-runtime` | 24.6 KiB | 0.6% |
| Other dependencies (`op-sqlite`, `netinfo`, `bootsplash`, etc.) | 288.6 KiB | 7.5% |

App code in `src/` makes up 3.1% of the pre-minification source size. Keeping parsing, backoff, and image fallback logic in small custom modules avoided pulling in heavier query or ORM libraries.

## Runtime optimizations

- **Startup (<3s target):** `hydrateFromDb()` runs `loadBreeds()`, `loadGroups()`, and `sync_meta` lookups concurrently on SQLite via JSI. `AnimatedSplash` stays visible until `sync.hydrated` is `true` and animates out with `useNativeDriver: true`, so the first screen rendered underneath is already populated.
- **Scrolling (60fps target):** `FlashList` recycles views across the 283-breed grid with `getItemType` and `overrideItemLayout`. `BreedCard` is memoized, filter attributes are pre-computed at parse time, search input is debounced (`250 ms`), and `BreedImage` runs in `lightweight` mode on grid cards to avoid per-cell timers and opacity animations during fast flings.
- **Memory (<150 MB target):** On Android, `MainApplication.kt` overrides Fresco's default bitmap cache (normally 25% of heap) down to **24 MB / 96 entries** (max 8 MB per bitmap) and **4 MB** encoded memory, enables `DownsampleMode.ALWAYS` with `resizeMultiplier={1.5}` and 2 decode threads, and caps the disk cache at **120 MB** LRU (`60 MB` / `20 MB` on low storage). `pickVariant()` avoids fetching full-resolution uploads for grid cards.
- **Detail screen transitions:** `BreedDetailsScreen` drives the hero parallax and header fade via `Animated.event(..., { useNativeDriver: true })` with `scrollEventThrottle={16}`. `GalleryTab` configures `getItemLayout`, `initialNumToRender={2}`, `windowSize={3}`, and prefetches `index ± 1`.

## Capturing live profiler & memory screenshots

Bundle size and unit tests were measured directly, while live FPS, React Profiler, and Memory Profiler captures require running the app on a physical device or emulator. When capturing them, save the images in `docs/screenshots/`:

1. **React Profiler (`docs/screenshots/profiler-list.png`):** Run `npm start`, open React Native DevTools (`j`), and record a commit while filtering and scrolling the full 283-breed list.
2. **Memory usage (`docs/screenshots/memory-scroll.png`):** Run `npm run android`, open **Android Studio -> Profiler -> Memory**, scroll through all 283 breeds, and capture the steady-state memory graph.
3. **FPS during scroll (`docs/screenshots/fps-scroll.png`):** Open the React Native Dev Menu -> **Show Perf Monitor** and capture UI/JS FPS during a fast fling.

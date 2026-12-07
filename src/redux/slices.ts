import {
  createAsyncThunk,
  createEntityAdapter,
  createSlice,
  type PayloadAction,
} from '@reduxjs/toolkit';
import { fetchAllBreeds, fetchBreed, fetchGroups } from '../apiService/dogApi';
import { config } from '../config';
import type { Breed, CoatFilter, Group, SizeBand } from '../models/breed';
import * as db from '../services/db';
import { prefetchListImages } from '../services/imagePrefetch';

// ---------- Normalized entities ----------

export const breedsAdapter = createEntityAdapter<Breed>({
  sortComparer: (a, b) => a.name.localeCompare(b.name),
});
export const groupsAdapter = createEntityAdapter<Group>({
  sortComparer: (a, b) => a.name.localeCompare(b.name),
});

// ---------- Thunks ----------

interface ThunkState {
  sync: SyncState;
  breeds: { ids: string[] };
}

export const hydrateFromDb = createAsyncThunk('sync/hydrate', async () => {
  await db.initDb();
  const [breeds, groups, lastSynced, lastError] = await Promise.all([
    db.loadBreeds(),
    db.loadGroups(),
    db.getMeta('last_synced_at'),
    db.getMeta('last_error'),
  ]);
  const ts = lastSynced ? Number(lastSynced) : null;
  return { breeds, groups, lastSyncedAt: ts && Number.isFinite(ts) ? ts : null, lastError };
});

export const syncBreeds = createAsyncThunk(
  'sync/run',
  async (_arg: { force?: boolean } | undefined) => {
    const [groups, all] = await Promise.all([fetchGroups(), fetchAllBreeds()]);
    const complete = all.failedPages.length === 0;
    await db.saveSync(all.breeds, groups, complete);
    const error = complete
      ? null
      : `${all.failedPages.length} of ${all.totalPages} pages couldn't be updated`;
    const now = Date.now();
    if (complete) {
      await db.setMeta('last_synced_at', String(now));
    }
    await db.setMeta('last_error', error);
    // Fire-and-forget: list thumbnails download in the background for offline use.
    prefetchListImages(all.breeds).catch(() => undefined);
    return { breeds: all.breeds, groups, complete, error, syncedAt: now };
  },
  {
    // Skip if already syncing, or offline, or the cache is still fresh.
    condition: (arg, { getState }) => {
      const { sync, breeds } = getState() as ThunkState;
      if (sync.status === 'syncing' || !sync.isOnline) {
        return false;
      }
      // An empty cache always syncs, whatever the stored timestamp says.
      if (arg?.force || breeds.ids.length === 0) {
        return true;
      }
      return !sync.lastSyncedAt || Date.now() - sync.lastSyncedAt > config.syncStaleMs;
    },
  },
);

/** Background refresh of one breed when its details screen opens. */
export const refreshBreed = createAsyncThunk('breeds/refreshOne', async (id: string) => {
  const breed = await fetchBreed(id, { retries: 1 });
  if (breed) {
    await db.saveBreed(breed);
  }
  return breed;
});

// ---------- Slices ----------

const breedsSlice = createSlice({
  name: 'breeds',
  initialState: breedsAdapter.getInitialState(),
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(hydrateFromDb.fulfilled, (s, a) => breedsAdapter.setAll(s, a.payload.breeds))
      .addCase(syncBreeds.fulfilled, (s, a) =>
        // A partial sync keeps cached breeds and overlays what arrived.
        a.payload.complete
          ? breedsAdapter.setAll(s, a.payload.breeds)
          : breedsAdapter.upsertMany(s, a.payload.breeds),
      )
      .addCase(refreshBreed.fulfilled, (s, a) => {
        if (a.payload) {
          breedsAdapter.upsertOne(s, a.payload);
        }
      });
  },
});

const groupsSlice = createSlice({
  name: 'groups',
  initialState: groupsAdapter.getInitialState(),
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(hydrateFromDb.fulfilled, (s, a) => groupsAdapter.setAll(s, a.payload.groups))
      .addCase(syncBreeds.fulfilled, (s, a) => {
        if (a.payload.groups.length > 0) {
          groupsAdapter.setAll(s, a.payload.groups);
        }
      });
  },
});

export interface FiltersState {
  query: string;
  groupIds: string[];
  sizes: SizeBand[];
  coats: CoatFilter[];
  hypoallergenicOnly: boolean;
  minKids: number;
  minDogs: number;
  minStrangers: number;
}

export const initialFilters: FiltersState = {
  query: '',
  groupIds: [],
  sizes: [],
  coats: [],
  hypoallergenicOnly: false,
  minKids: 0,
  minDogs: 0,
  minStrangers: 0,
};

const toggle = <T>(list: T[], v: T) =>
  list.includes(v) ? list.filter(x => x !== v) : [...list, v];

type TraitMinKey = 'minKids' | 'minDogs' | 'minStrangers';

const filtersSlice = createSlice({
  name: 'filters',
  initialState: initialFilters,
  reducers: {
    setQuery: (s, a: PayloadAction<string>) => {
      s.query = a.payload;
    },
    toggleGroup: (s, a: PayloadAction<string>) => {
      s.groupIds = toggle(s.groupIds, a.payload);
    },
    setOnlyGroup: (s, a: PayloadAction<string | null>) => {
      s.groupIds = a.payload ? [a.payload] : [];
    },
    toggleSize: (s, a: PayloadAction<SizeBand>) => {
      s.sizes = toggle(s.sizes, a.payload);
    },
    toggleCoat: (s, a: PayloadAction<CoatFilter>) => {
      s.coats = toggle(s.coats, a.payload);
    },
    setHypoallergenicOnly: (s, a: PayloadAction<boolean>) => {
      s.hypoallergenicOnly = a.payload;
    },
    setTraitMin: (s, a: PayloadAction<{ key: TraitMinKey; value: number }>) => {
      s[a.payload.key] = a.payload.value;
    },
    resetFilters: s => ({ ...initialFilters, query: s.query }),
  },
});

export type SyncStatus = 'idle' | 'syncing' | 'error';

export interface SyncState {
  hydrated: boolean;
  status: SyncStatus;
  isOnline: boolean;
  lastSyncedAt: number | null;
  /** Shown as a banner over cached data; null when the last sync was complete. */
  error: string | null;
}

const initialSync: SyncState = {
  hydrated: false,
  status: 'idle',
  isOnline: true,
  lastSyncedAt: null,
  error: null,
};

const syncSlice = createSlice({
  name: 'sync',
  initialState: initialSync,
  reducers: {
    setOnline: (s, a: PayloadAction<boolean>) => {
      s.isOnline = a.payload;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(hydrateFromDb.fulfilled, (s, a) => {
        s.hydrated = true;
        s.lastSyncedAt = a.payload.lastSyncedAt;
        s.error = a.payload.lastError;
      })
      .addCase(hydrateFromDb.rejected, s => {
        s.hydrated = true;
        s.error = 'Saved data could not be read';
      })
      .addCase(syncBreeds.pending, s => {
        s.status = 'syncing';
      })
      .addCase(syncBreeds.fulfilled, (s, a) => {
        s.status = a.payload.complete ? 'idle' : 'error';
        s.error = a.payload.error;
        if (a.payload.complete) {
          s.lastSyncedAt = a.payload.syncedAt;
        }
      })
      .addCase(syncBreeds.rejected, (s, a) => {
        s.status = 'error';
        s.error = a.error.message ? `Couldn't sync: ${a.error.message}` : "Couldn't sync";
      });
  },
});

export const breedsReducer = breedsSlice.reducer;
export const groupsReducer = groupsSlice.reducer;
export const filtersReducer = filtersSlice.reducer;
export const syncReducer = syncSlice.reducer;
export const filtersActions = filtersSlice.actions;
export const syncActions = syncSlice.actions;

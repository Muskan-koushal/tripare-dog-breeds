import NetInfo from '@react-native-community/netinfo';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { hydrateFromDb, syncActions, syncBreeds } from '../redux/slices';
import { useAppDispatch } from '../redux/store';

export function useDebounce<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

/**
 * Boot: read the SQLite cache first (UI is usable offline within a frame or
 * two), then sync in the background if online and stale.
 * Afterwards: re-sync when the network comes back or the app is foregrounded.
 */
export function useOfflineSync() {
  const dispatch = useAppDispatch();
  const wasOnline = useRef<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    dispatch(hydrateFromDb()).finally(() => {
      if (!cancelled) {
        dispatch(syncBreeds());
      }
    });

    const unsubNet = NetInfo.addEventListener(state => {
      // isInternetReachable is null while unknown: treat as online until proven otherwise.
      const online = state.isConnected !== false && state.isInternetReachable !== false;
      dispatch(syncActions.setOnline(online));
      if (online && wasOnline.current === false) {
        dispatch(syncBreeds({ force: true }));
      }
      wasOnline.current = online;
    });

    const appSub = AppState.addEventListener('change', s => {
      if (s === 'active') {
        dispatch(syncBreeds());
      }
    });

    return () => {
      cancelled = true;
      unsubNet();
      appSub.remove();
    };
  }, [dispatch]);
}

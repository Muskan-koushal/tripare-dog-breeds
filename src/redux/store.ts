import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { breedsReducer, filtersReducer, groupsReducer, syncReducer } from './slices';

export const createStore = () =>
  configureStore({
    reducer: {
      breeds: breedsReducer,
      groups: groupsReducer,
      filters: filtersReducer,
      sync: syncReducer,
    },
    // 283 rich entities: the dev-only immutability/serializability checks
    // walk the whole tree on every action and slow dev builds noticeably.
    middleware: getDefault =>
      getDefault({ immutableCheck: false, serializableCheck: false }),
  });

export const store = createStore();

export type AppStore = ReturnType<typeof createStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

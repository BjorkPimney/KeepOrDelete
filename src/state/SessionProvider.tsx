/**
 * Glue between the pure session reducer and the outside world.
 *
 * React Context lets every screen read the same session without passing
 * props down through each component. This provider owns all side effects:
 *   1. restoring saved progress on launch,
 *   2. saving progress after changes (debounced),
 *   3. paging photos in from the library as the queue runs low,
 *   4. the delete flow on the Review screen.
 * Screens call `useSession()` and stay simple.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { filterToQuery } from '@/core/filters';
import { parseSaved, serialize, STORAGE_KEY } from '@/core/persistence';
import {
  initialState,
  selectNeedsMore,
  sessionReducer,
  toSaved,
  type Action,
} from '@/core/session';
import type { Filter, SessionState } from '@/core/types';
import { deleteFromLibrary, fetchPage, measureBytes, MediaLibrary } from '@/media/library';

export interface DeleteResult {
  deleted: number;
  bytes: number;
  /** Photos whose size couldn't be read (usually iCloud-only). */
  unknownSizes: number;
}

interface SessionContextValue {
  state: SessionState;
  dispatch: (action: Action) => void;
  /** True once saved progress has been restored. */
  hydrated: boolean;
  permission: MediaLibrary.PermissionResponse | null;
  requestPermission: () => Promise<MediaLibrary.PermissionResponse>;
  loading: boolean;
  loadError: string | null;
  retryLoad: () => void;
  setFilter: (filter: Filter) => void;
  /** Deletes everything in the trash. Resolves null if the user cancelled. */
  commitDelete: () => Promise<DeleteResult | null>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

const SAVE_DEBOUNCE_MS = 400;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(sessionReducer, undefined, initialState);
  const [hydrated, setHydrated] = useState(false);
  const [permission, requestPermission] = MediaLibrary.usePermissions({
    granularPermissions: ['photo', 'video'],
  });
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Refs hold values that must survive re-renders but shouldn't cause one.
  // The cursor is "where the next page starts" for the current filter.
  const cursorRef = useRef<string | undefined>(undefined);
  const loadingRef = useRef(false);
  // Bumped on every filter change. A page that arrives for an older
  // generation belongs to the previous filter and is thrown away.
  const generationRef = useRef(0);

  // 1. Restore saved progress once, on launch.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((json) => {
        const saved = parseSaved(json);
        if (!cancelled && saved) dispatch({ type: 'HYDRATE', saved });
      })
      .catch(() => {
        // Unreadable storage: start fresh rather than block the app.
      })
      .finally(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Save after changes. Debouncing turns a burst of fast swipes into one
  //    write instead of one per swipe.
  const { decisions, trash, stats, filter } = state;
  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, serialize(toSaved(state))).catch(() => {});
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // Only the saved fields matter; paging changes don't need a write.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, decisions, trash, stats, filter]);

  // 3. Paging.
  const loadMore = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    const generation = generationRef.current;
    try {
      const page = await fetchPage(filterToQuery(filter), cursorRef.current);
      if (generation !== generationRef.current) return; // filter changed mid-request
      cursorRef.current = page.endCursor;
      setLoadError(null);
      dispatch({ type: 'PAGE_LOADED', photos: page.photos, hasNextPage: page.hasNextPage });
    } catch (e) {
      if (generation === generationRef.current) {
        setLoadError(e instanceof Error ? e.message : 'Couldn’t read your photos.');
      }
    } finally {
      // If the filter changed meanwhile, setFilter already reset these and a
      // newer request may be running; don't clobber its flags.
      if (generation === generationRef.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }, [filter]);

  const granted = permission?.granted === true;
  const needsMore = selectNeedsMore(state);

  // Runs after every page lands. If the page was mostly photos already kept
  // in earlier sessions, the queue is still short, so this fetches again.
  // It stops once the queue is full, the library is exhausted, or a load fails.
  useEffect(() => {
    if (hydrated && granted && needsMore && !loading && !loadError) void loadMore();
  }, [hydrated, granted, needsMore, loading, loadError, loadMore, state.loaded.length]);

  const retryLoad = useCallback(() => setLoadError(null), []);

  const setFilter = useCallback((next: Filter) => {
    generationRef.current++;
    cursorRef.current = undefined;
    loadingRef.current = false;
    setLoading(false);
    setLoadError(null);
    dispatch({ type: 'SET_FILTER', filter: next });
  }, []);

  // 4. Delete everything in the trash.
  const commitDelete = useCallback(async (): Promise<DeleteResult | null> => {
    const ids = Object.keys(trash);
    if (ids.length === 0) return { deleted: 0, bytes: 0, unknownSizes: 0 };
    // Measure first: once deleted, the files can't be measured.
    const { bytes, unknown } = await measureBytes(ids);
    const ok = await deleteFromLibrary(ids);
    if (!ok) return null;
    dispatch({ type: 'DELETE_COMMITTED', ids, bytesFreed: bytes });
    return { deleted: ids.length, bytes, unknownSizes: unknown };
  }, [trash]);

  const value = useMemo<SessionContextValue>(
    () => ({
      state,
      dispatch,
      hydrated,
      permission,
      requestPermission,
      loading,
      loadError,
      retryLoad,
      setFilter,
      commitDelete,
    }),
    [state, hydrated, permission, requestPermission, loading, loadError, retryLoad, setFilter, commitDelete],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}

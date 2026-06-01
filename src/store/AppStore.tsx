import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { attachArtistGenres, searchTracks } from '../api/spotify';
import {
  getManualEnergies,
  setManualEnergy as persistManualEnergy,
} from '../cache/enrichmentCache';
import {
  BUFFER_TARGET,
  DEFAULT_FILTERS,
  MAX_SPOTIFY_OFFSET,
  RESULTS_PAGE_SIZE,
  SPOTIFY_PAGE_SIZE,
} from '../config';
import { enrichTracks } from '../enrichment/enrich';
import { filterTracks, page } from '../logic/filterSort';
import { FilterCriteria, Track } from '../types';

type View = 'filters' | 'results';

interface AppContextValue {
  view: View;
  filters: FilterCriteria;
  setFilters: (patch: Partial<FilterCriteria>) => void;
  resetFilters: () => void;

  loading: boolean; // blocking first-page load
  loadingMore: boolean; // background buffering / next-page fetch
  error: string | null;

  visibleTracks: Track[];
  pageIndex: number;
  matchedCount: number;
  unknownCount: number;
  totalDisplayed: number;
  hasNextPage: boolean;
  noResults: boolean;

  runSearch: () => void;
  nextPage: () => void;
  prevPage: () => void;
  goToFilters: () => void;
  goToResults: () => void;
  setTrackEnergy: (spotifyId: string, energy: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function buildQuery(f: FilterCriteria): string {
  if (f.genre && f.genre.trim()) return `genre:"${f.genre.trim()}"`;
  return 'year:2018-2026'; // broad fallback when no genre is chosen
}

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

function mergeDedup(existing: Track[], incoming: Track[]): Track[] {
  const byId = new Map<string, Track>();
  for (const t of existing) byId.set(t.spotifyId, t);
  for (const t of incoming) {
    const prev = byId.get(t.spotifyId);
    if (prev && prev.searchRank <= t.searchRank) continue; // keep the better-ranked copy
    byId.set(t.spotifyId, { ...t, energyManual: prev?.energyManual ?? t.energyManual });
  }
  return Array.from(byId.values());
}

export function AppProvider({ children }: { children: ReactNode }) {
  // --- Mutable buffer state (refs: read/written inside async loops, race-safe) ---
  const poolRef = useRef<Track[]>([]);
  const offsetRef = useRef(0);
  const exhaustedRef = useRef(false);
  const queryRef = useRef('');
  const searchIdRef = useRef(0); // bumped each runSearch; stale fetches discard their results
  const fillLockRef = useRef<Promise<void> | null>(null); // single-flight buffering
  const filtersRef = useRef<FilterCriteria>(DEFAULT_FILTERS);
  const pageIndexRef = useRef(0);

  // --- Render state ---
  const [filters, setFiltersState] = useState<FilterCriteria>(DEFAULT_FILTERS);
  const [view, setView] = useState<View>('filters');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageIndex, setPageIndexState] = useState(0);
  const [tick, setTick] = useState(0); // forces recompute after poolRef mutates

  const bump = useCallback(() => setTick((n) => n + 1), []);
  const setPageIndex = useCallback((n: number) => {
    pageIndexRef.current = n;
    setPageIndexState(n);
  }, []);

  const setFilters = useCallback((patch: Partial<FilterCriteria>) => {
    setFiltersState((prev) => {
      const next = { ...prev, ...patch };
      filtersRef.current = next;
      return next;
    });
  }, []);

  const resetFilters = useCallback(() => {
    filtersRef.current = DEFAULT_FILTERS;
    setFiltersState(DEFAULT_FILTERS);
  }, []);

  const displayedCount = useCallback(
    (f: FilterCriteria) => filterTracks(poolRef.current, f).tracks.length,
    [],
  );

  const fetchOnePage = useCallback(
    async (f: FilterCriteria, searchId: number) => {
      const raw = await searchTracks(queryRef.current, offsetRef.current);
      if (searchId !== searchIdRef.current) return; // a newer search superseded us
      offsetRef.current += SPOTIFY_PAGE_SIZE;
      if (raw.length < SPOTIFY_PAGE_SIZE || offsetRef.current >= MAX_SPOTIFY_OFFSET) {
        exhaustedRef.current = true;
      }
      if (raw.length === 0) return;

      const withGenres = await attachArtistGenres(raw);
      let enriched = await enrichTracks(withGenres);
      const manual = await getManualEnergies(enriched.map((t) => t.spotifyId));
      if (manual.size > 0) {
        enriched = enriched.map((t) =>
          manual.has(t.spotifyId) ? { ...t, energyManual: manual.get(t.spotifyId) } : t,
        );
      }
      if (searchId !== searchIdRef.current) return; // discard stale results
      poolRef.current = mergeDedup(poolRef.current, enriched);
      bump();
    },
    [bump],
  );

  // Fetch+enrich Spotify pages until `needed` tracks are displayable (or Spotify is
  // exhausted). Single-flight: concurrent callers chain so we never double-fetch an offset.
  const ensureBuffered = useCallback(
    (needed: number, f: FilterCriteria, searchId: number): Promise<void> => {
      const run = async () => {
        while (
          searchId === searchIdRef.current &&
          !exhaustedRef.current &&
          displayedCount(f) < needed
        ) {
          await fetchOnePage(f, searchId);
        }
      };
      const prev = fillLockRef.current ?? Promise.resolve();
      const next = prev.then(run, run); // run regardless of a prior rejection
      fillLockRef.current = next.finally(() => {
        if (fillLockRef.current === next) fillLockRef.current = null;
      });
      return fillLockRef.current;
    },
    [displayedCount, fetchOnePage],
  );

  const runSearch = useCallback(() => {
    const f = filtersRef.current;
    const searchId = ++searchIdRef.current;
    poolRef.current = [];
    offsetRef.current = 0;
    exhaustedRef.current = false;
    queryRef.current = buildQuery(f);
    fillLockRef.current = null;
    setPageIndex(0);
    setError(null);
    setView('results');
    setLoading(true);
    bump();

    (async () => {
      try {
        await ensureBuffered(RESULTS_PAGE_SIZE, f, searchId); // first page fast
      } catch (e) {
        if (searchId === searchIdRef.current) setError(errMsg(e));
      } finally {
        if (searchId === searchIdRef.current) setLoading(false);
      }
      // Non-blocking top-up to a full buffer for smoother "Next 10".
      ensureBuffered(BUFFER_TARGET, f, searchId).catch(() => {});
    })();
  }, [bump, ensureBuffered, setPageIndex]);

  const nextPage = useCallback(() => {
    const f = filtersRef.current;
    const searchId = searchIdRef.current;
    const target = pageIndexRef.current + 1;
    const needed = (target + 1) * RESULTS_PAGE_SIZE; // keep one page ahead buffered
    setLoadingMore(true);
    ensureBuffered(needed, f, searchId)
      .catch(() => {})
      .finally(() => {
        if (searchId !== searchIdRef.current) return;
        const displayed = filterTracks(poolRef.current, f).tracks.length;
        if (target * RESULTS_PAGE_SIZE < displayed) setPageIndex(target);
        setLoadingMore(false);
      });
  }, [ensureBuffered, setPageIndex]);

  const goToFilters = useCallback(() => setView('filters'), []);
  const goToResults = useCallback(() => setView('results'), []);
  const prevPage = useCallback(
    () => setPageIndex(Math.max(0, pageIndexRef.current - 1)),
    [setPageIndex],
  );

  const setTrackEnergy = useCallback(
    (spotifyId: string, energy: number) => {
      poolRef.current = poolRef.current.map((t) =>
        t.spotifyId === spotifyId ? { ...t, energyManual: energy } : t,
      );
      bump();
      persistManualEnergy(spotifyId, energy).catch(() => {});
    },
    [bump],
  );

  const { tracks: orderedTracks, matchedCount, unknownCount } = useMemo(
    () => filterTracks(poolRef.current, filters),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filters, tick],
  );
  const visibleTracks = useMemo(
    () => page(orderedTracks, pageIndex),
    [orderedTracks, pageIndex],
  );
  const totalDisplayed = orderedTracks.length;
  const hasNextPage =
    (pageIndex + 1) * RESULTS_PAGE_SIZE < totalDisplayed || !exhaustedRef.current;
  const noResults = !loading && totalDisplayed === 0;

  const value: AppContextValue = {
    view,
    filters,
    setFilters,
    resetFilters,
    loading,
    loadingMore,
    error,
    visibleTracks,
    pageIndex,
    matchedCount,
    unknownCount,
    totalDisplayed,
    hasNextPage,
    noResults,
    runSearch,
    nextPage,
    prevPage,
    goToFilters,
    goToResults,
    setTrackEnergy,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within an AppProvider');
  return ctx;
}

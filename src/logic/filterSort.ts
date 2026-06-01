import { RESULTS_PAGE_SIZE } from '../config';
import { FilterCriteria, Track } from '../types';

// Pure match → sort → page logic (spec §6), refined:
//  - Genre match is lenient: a track is excluded only if it HAS genres and none match.
//    Spotify frequently returns empty artist-genre arrays, and the search is already
//    genre-seeded, so empty-genre tracks are kept rather than wrongly dropped.
//  - Tracks missing the data a filter needs (unknown BPM / energy) are routed to a
//    separate bucket and surfaced at the end (labeled) instead of silently dropped.
//  - "Popularity" uses popularityProxy (Spotify popularity is gone in Dev Mode).

export function effectiveEnergy(t: Track): number | undefined {
  return t.energyManual ?? t.energy;
}

function matchesGenre(t: Track, genre: string | null): boolean {
  if (!genre) return true;
  if (t.genres.length === 0) return true; // unknown genres: trust the genre-seeded search
  const g = genre.toLowerCase();
  return t.genres.some((x) => x.includes(g));
}

type Bucket = 'matched' | 'unknown' | 'excluded';

function classify(t: Track, c: FilterCriteria): Bucket {
  if (!matchesGenre(t, c.genre)) return 'excluded';

  let unknown = false;

  if (c.targetBpm != null) {
    if (t.bpm == null) unknown = true;
    else if (Math.abs(t.bpm - c.targetBpm) > c.bpmTolerance) return 'excluded';
  }

  if (c.targetEnergy != null) {
    const e = effectiveEnergy(t);
    if (e == null) unknown = true;
    else if (Math.abs(e - c.targetEnergy) > c.energyTolerance) return 'excluded';
  }

  return unknown ? 'unknown' : 'matched';
}

function byPopularity(a: Track, b: Track): number {
  return b.popularityProxy - a.popularityProxy || a.searchRank - b.searchRank;
}

function sortMatched(a: Track, b: Track, c: FilterCriteria): number {
  if (c.sortBy === 'popularity') return byPopularity(a, b);
  // bpmClosest: nearest to target first, popularity proxy as the tiebreaker.
  const da = c.targetBpm != null && a.bpm != null ? Math.abs(a.bpm - c.targetBpm) : 0;
  const db = c.targetBpm != null && b.bpm != null ? Math.abs(b.bpm - c.targetBpm) : 0;
  return da !== db ? da - db : byPopularity(a, b);
}

export interface FilterResult {
  /** matched (sorted), followed by unknown-data tracks (sorted) when includeUnknownBpm. */
  tracks: Track[];
  matchedCount: number;
  unknownCount: number;
}

export function filterTracks(pool: Track[], c: FilterCriteria): FilterResult {
  const matched: Track[] = [];
  const unknown: Track[] = [];
  for (const t of pool) {
    const bucket = classify(t, c);
    if (bucket === 'matched') matched.push(t);
    else if (bucket === 'unknown') unknown.push(t);
  }
  matched.sort((a, b) => sortMatched(a, b, c));
  unknown.sort(byPopularity);

  return {
    tracks: c.includeUnknownBpm ? [...matched, ...unknown] : matched,
    matchedCount: matched.length,
    unknownCount: unknown.length,
  };
}

export function page<T>(all: T[], pageIndex: number, size = RESULTS_PAGE_SIZE): T[] {
  return all.slice(pageIndex * size, pageIndex * size + size);
}

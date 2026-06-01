// Core domain types for DJ Track Suggester.
// See the MVP build spec §3. A few fields are refined from the spec to match
// the live API reality (verified May 2026):
//   - Spotify `popularity` was removed in Dev Mode (Feb 2026), so we keep it
//     optional and lean on `popularityProxy` derived from search-relevance rank.
//   - ReccoBeats returns no musical key, so Camelot `key` comes only from GetSongBPM.

export type Camelot = string; // e.g. "8A", "5B"

export type EnrichmentSource = 'reccobeats' | 'getsongbpm' | 'none';

export interface Track {
  // --- From Spotify ---
  spotifyId: string;
  title: string;
  artist: string;
  artistIds: string[]; // used to look up genres (one request per artist)
  album?: string;
  artworkUrl?: string;

  /** Real Spotify popularity (0–100). Absent in Development Mode since Feb 2026;
   *  kept optional so it lights up automatically under Extended Quota access. */
  popularity?: number;
  /** 0-based position in Spotify's relevance-ordered results (0 = most relevant). */
  searchRank: number;
  /** 0–100 popularity stand-in derived from `searchRank`. Labeled "approximate" in the UI. */
  popularityProxy: number;

  genres: string[]; // from Spotify artist genres (lower-cased)

  // --- From enrichment (ReccoBeats / GetSongBPM) — may be missing ---
  bpm?: number;
  energy?: number; // normalized 0–100 (see enrichment/normalizeEnergy)
  /** true when energy is a derived proxy (e.g. GetSongBPM danceability) rather than measured. */
  energyApproximate?: boolean;
  key?: Camelot;
  enrichmentSource?: EnrichmentSource;

  // --- App state ---
  energyManual?: number; // 0–100, user override; authoritative when present
}

export interface FilterCriteria {
  genre: string | null;
  targetBpm: number | null;
  bpmTolerance: number; // default 5
  targetEnergy: number | null; // 0–100
  energyTolerance: number; // default 15
  sortBy: 'bpmClosest' | 'popularity';
  /** When true, tracks with unknown BPM are surfaced at the end (clearly labeled)
   *  instead of being dropped when a target BPM is set. */
  includeUnknownBpm: boolean;
}

/** Result of the per-track enrichment lookup (before merging onto a Track). */
export interface EnrichmentResult {
  bpm?: number;
  energy?: number; // normalized 0–100
  energyApproximate?: boolean;
  key?: Camelot;
  source: EnrichmentSource;
}

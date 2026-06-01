import { FilterCriteria } from './types';

// ---------------------------------------------------------------------------
// Secrets / endpoints
//
// EXPO_PUBLIC_* env vars are INLINED into the JS bundle and are readable by end
// users (see https://docs.expo.dev/guides/environment-variables/). The Spotify
// client *secret* must therefore NEVER live here — it stays in the token proxy
// (see /server). We only ever hold the proxy URL and the (low-sensitivity,
// backlink-gated) GetSongBPM key client-side.
//
// Static dot-access (process.env.EXPO_PUBLIC_X) is required for inlining to work.
// ---------------------------------------------------------------------------

/** Base URL of the deployed token proxy Worker, e.g. https://dj-token.<you>.workers.dev */
export const TOKEN_PROXY_URL = process.env.EXPO_PUBLIC_TOKEN_PROXY_URL ?? '';

/** Free GetSongBPM API key (https://getsongbpm.com/api). Backlink is mandatory. */
export const GETSONGBPM_API_KEY = process.env.EXPO_PUBLIC_GETSONGBPM_KEY ?? '';

// --- API base URLs ---
export const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';
export const RECCOBEATS_API_BASE = 'https://api.reccobeats.com/v1';
export const GETSONGBPM_API_BASE = 'https://api.getsong.co';

// --- Tunables ---
export const SPOTIFY_PAGE_SIZE = 10; // Spotify Dev Mode max `limit` (Feb 2026 change)
export const RESULTS_PAGE_SIZE = 10; // "10 at a time" UX
export const BUFFER_TARGET = 40; // fetch+enrich at least this many before paging the filtered pool
export const RECCOBEATS_BATCH_SIZE = 40; // Spotify ids per audio-features request (chunked, undocumented cap)
export const MAX_SPOTIFY_OFFSET = 250; // safety cap so a very restrictive filter can't page forever

/** Seed list of common DJ genres for the Filters screen. */
export const DJ_GENRES = [
  'house',
  'tech house',
  'deep house',
  'techno',
  'minimal',
  'trance',
  'drum & bass',
  'dubstep',
  'garage',
  'hip-hop',
  'r&b',
  'pop',
  'disco',
  'funk',
  'afrobeats',
  'amapiano',
  'reggaeton',
  'electro',
];

export const DEFAULT_FILTERS: FilterCriteria = {
  genre: null,
  targetBpm: 124,
  bpmTolerance: 5,
  targetEnergy: 70,
  energyTolerance: 15,
  sortBy: 'bpmClosest',
  includeUnknownBpm: true,
};

export const isSpotifyConfigured = (): boolean => TOKEN_PROXY_URL.trim().length > 0;
export const isGetSongBpmConfigured = (): boolean => GETSONGBPM_API_KEY.trim().length > 0;

import { SPOTIFY_API_BASE, SPOTIFY_PAGE_SIZE } from '../config';
import { Track } from '../types';
import { getAccessToken } from './spotifyAuth';

// Build a query string without relying on the URL/URLSearchParams polyfill,
// which is historically unreliable on React Native/Hermes.
function qs(params: Record<string, string | number>): string {
  const parts = Object.entries(params).map(
    ([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`,
  );
  return parts.length ? `?${parts.join('&')}` : '';
}

async function spotifyGet<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const url = SPOTIFY_API_BASE + path + qs(params);
  const doFetch = (token: string) =>
    fetch(url, { headers: { Authorization: `Bearer ${token}` } });

  let res = await doFetch(await getAccessToken());
  if (res.status === 401) {
    res = await doFetch(await getAccessToken(true)); // token expired/invalid — refresh once
  }
  if (res.status === 429) {
    const retry = res.headers.get('Retry-After');
    throw new Error(`Spotify rate-limited (429)${retry ? `; retry after ${retry}s` : ''}.`);
  }
  if (!res.ok) {
    throw new Error(`Spotify ${path} returned ${res.status}: ${await res.text().catch(() => '')}`);
  }
  return (await res.json()) as T;
}

/** Popularity stand-in derived from search-relevance rank (Spotify popularity was
 *  removed from the track object in Dev Mode, Feb 2026). Monotonic decay, 0 = top. */
export function popularityProxyFromRank(rank: number): number {
  return Math.round(100 * Math.exp(-rank / 60));
}

interface SpotifyImage {
  url: string;
  height: number | null;
  width: number | null;
}
interface SpotifyArtistRef {
  id: string;
  name: string;
}
interface SpotifyTrackItem {
  id: string;
  name: string;
  artists: SpotifyArtistRef[];
  album?: { name?: string; images?: SpotifyImage[] };
  popularity?: number; // present only under Extended Quota
}
interface SpotifySearchResponse {
  tracks?: { items: SpotifyTrackItem[]; total: number };
}

function pickArtwork(images?: SpotifyImage[]): string | undefined {
  if (!images || images.length === 0) return undefined;
  // Spotify returns largest-first; index 1 is typically ~300px, ideal for a card.
  return (images[1] ?? images[0]).url;
}

/** One page of Spotify search results (max 10 in Dev Mode), mapped to partial Tracks
 *  (genres are attached separately via attachArtistGenres). `offset` sets searchRank. */
export async function searchTracks(query: string, offset: number): Promise<Track[]> {
  const data = await spotifyGet<SpotifySearchResponse>('/search', {
    q: query,
    type: 'track',
    limit: SPOTIFY_PAGE_SIZE,
    offset,
  });
  const items = data.tracks?.items ?? [];
  return items.map((it, i) => {
    const rank = offset + i;
    return {
      spotifyId: it.id,
      title: it.name,
      artist: it.artists[0]?.name ?? 'Unknown artist',
      artistIds: it.artists.map((a) => a.id).filter(Boolean),
      album: it.album?.name,
      artworkUrl: pickArtwork(it.album?.images),
      popularity: typeof it.popularity === 'number' ? it.popularity : undefined,
      searchRank: rank,
      popularityProxy: popularityProxyFromRank(rank),
      genres: [],
    };
  });
}

// --- Artist genres -----------------------------------------------------------
// GET /artists?ids= (batch) was removed in Feb 2026, so we fetch one artist at a
// time and cache by artist id for the session (genres rarely change).
const genreCache = new Map<string, string[]>();

interface SpotifyArtist {
  id: string;
  genres?: string[];
}

export async function getArtistGenres(artistId: string): Promise<string[]> {
  const cached = genreCache.get(artistId);
  if (cached) return cached;
  try {
    const data = await spotifyGet<SpotifyArtist>(`/artists/${artistId}`);
    const genres = (data.genres ?? []).map((g) => g.toLowerCase());
    genreCache.set(artistId, genres);
    return genres;
  } catch {
    genreCache.set(artistId, []); // cache the miss so we don't retry it every page
    return [];
  }
}

/** Returns copies of `tracks` with `genres` populated from their artists. */
export async function attachArtistGenres(tracks: Track[]): Promise<Track[]> {
  const uniqueIds = Array.from(new Set(tracks.flatMap((t) => t.artistIds)));
  await Promise.all(uniqueIds.map((id) => getArtistGenres(id))); // warm the cache
  return tracks.map((t) => ({
    ...t,
    genres: Array.from(new Set(t.artistIds.flatMap((id) => genreCache.get(id) ?? []))),
  }));
}

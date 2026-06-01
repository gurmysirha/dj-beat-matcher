import { GETSONGBPM_API_BASE, GETSONGBPM_API_KEY, isGetSongBpmConfigured } from '../config';
import { Camelot } from '../types';
import { openKeyToCamelot } from '../util/camelot';

// GetSongBPM (fallback enrichment source). Matched by artist + title.
//   GET https://api.getsong.co/search/?api_key=KEY&type=both&lookup=song:TITLE artist:ARTIST
// Response: { search: [ { tempo, key_of, open_key, danceability, acousticness, artist:{...} } ] }
// A non-matching query returns { search: { error: "no result" } } (object, not array).
// Numeric fields arrive as strings (e.g. tempo "220"). No energy field — we derive a
// proxy from danceability (already ~0–100). A visible backlink to GetSongBPM.com is
// mandatory (rendered in the app footer).

export interface GetSongBpmResult {
  bpm?: number;
  key?: Camelot;
  danceability?: number; // 0–100, used as an energy proxy
}

interface GsbSong {
  id?: string;
  title?: string;
  tempo?: string | number;
  key_of?: string;
  open_key?: string;
  danceability?: string | number;
}
interface GsbSearchResponse {
  search?: GsbSong[] | { error?: string };
}

function num(v: string | number | undefined): number | undefined {
  if (v == null) return undefined;
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : undefined;
}

function toResult(song: GsbSong | undefined): GetSongBpmResult | null {
  if (!song) return null;
  const bpm = num(song.tempo);
  const key = openKeyToCamelot(song.open_key) ?? (song.key_of || undefined);
  const danceability = num(song.danceability);
  if (bpm == null && key == null && danceability == null) return null;
  return { bpm, key, danceability };
}

async function search(type: 'both' | 'song', lookup: string): Promise<GsbSong | undefined> {
  const url =
    `${GETSONGBPM_API_BASE}/search/` +
    `?api_key=${encodeURIComponent(GETSONGBPM_API_KEY)}` +
    `&type=${type}&lookup=${encodeURIComponent(lookup)}`;
  try {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const data = (await res.json()) as GsbSearchResponse;
    if (!data.search || !Array.isArray(data.search)) return undefined; // {error:"no result"}
    return data.search[0];
  } catch {
    return undefined;
  }
}

/** Look up BPM + Camelot key (+ danceability for an energy proxy) by artist & title.
 *  Tries song+artist first, then song-title only (artist spellings vary across catalogs). */
export async function getSongBpm(artist: string, title: string): Promise<GetSongBpmResult | null> {
  if (!isGetSongBpmConfigured()) return null;
  const both = await search('both', `song:${title} artist:${artist}`);
  const song = both ?? (await search('song', title));
  return toResult(song);
}

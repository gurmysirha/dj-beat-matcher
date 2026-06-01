import { RECCOBEATS_API_BASE, RECCOBEATS_BATCH_SIZE } from '../config';
import { Camelot } from '../types';
import { spotifyKeyToCamelot } from '../util/camelot';

// ReccoBeats audio features (primary enrichment source).
//   GET https://api.reccobeats.com/v1/audio-features?ids=<spotifyId,spotifyId,...>
// Accepts Spotify track ids directly. Response: { content: [ { href, energy, tempo, ... } ] }
// where href = https://open.spotify.com/track/<spotifyId> maps a result back to its id.
// Energy is 0–1; no musical key is normally returned (we capture key/mode if present).
// Free tier throttles aggressively (HTTP 429), so we chunk + back off.

export interface ReccoFeatures {
  bpm?: number;
  energy01?: number; // 0–1, normalized to 0–100 by the enrichment layer
  key?: Camelot;
}

interface ReccoItem {
  id?: string;
  href?: string;
  energy?: number;
  tempo?: number;
  key?: number; // present only if ReccoBeats mirrors Spotify's key/mode
  mode?: number;
}
interface ReccoResponse {
  content?: ReccoItem[];
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function spotifyIdFromHref(href?: string): string | undefined {
  const m = href?.match(/track\/([A-Za-z0-9]+)/);
  return m ? m[1] : undefined;
}

async function fetchBatch(ids: string[]): Promise<Map<string, ReccoFeatures>> {
  const out = new Map<string, ReccoFeatures>();
  if (ids.length === 0) return out;

  const url = `${RECCOBEATS_API_BASE}/audio-features?ids=${ids.map(encodeURIComponent).join(',')}`;
  let res = await fetch(url);

  if (res.status === 429) {
    const retry = Number(res.headers.get('Retry-After')) || 1;
    await delay(Math.min(retry, 5) * 1000);
    res = await fetch(url);
  }

  // Unknown per-request id cap: if the server rejects a large batch, split and retry.
  if (res.status === 400 && ids.length > 5) {
    const mid = Math.ceil(ids.length / 2);
    const a = await fetchBatch(ids.slice(0, mid));
    await delay(200);
    const b = await fetchBatch(ids.slice(mid));
    return new Map([...a, ...b]);
  }

  if (!res.ok) return out; // degrade gracefully — these ids fall through to GetSongBPM

  const data = (await res.json()) as ReccoResponse;
  for (const item of data.content ?? []) {
    const sid = spotifyIdFromHref(item.href) ?? item.id;
    if (!sid) continue;
    out.set(sid, {
      bpm: typeof item.tempo === 'number' ? item.tempo : undefined,
      energy01: typeof item.energy === 'number' ? item.energy : undefined,
      key: spotifyKeyToCamelot(item.key, item.mode),
    });
  }
  return out;
}

/** Look up ReccoBeats features for many Spotify ids. Chunked + throttled.
 *  Returns a map keyed by Spotify id; ids with no data are simply absent. */
export async function getReccoBeatsFeatures(
  spotifyIds: string[],
): Promise<Map<string, ReccoFeatures>> {
  const result = new Map<string, ReccoFeatures>();
  const chunks = chunk(spotifyIds, RECCOBEATS_BATCH_SIZE);
  for (let i = 0; i < chunks.length; i++) {
    for (const [k, v] of await fetchBatch(chunks[i])) result.set(k, v);
    if (i < chunks.length - 1) await delay(300); // be polite between requests
  }
  return result;
}

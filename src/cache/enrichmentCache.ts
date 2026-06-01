import AsyncStorage from '@react-native-async-storage/async-storage';
import { EnrichmentResult } from '../types';

// Persistent cache of enrichment results, keyed by Spotify track id. Critical for
// speed mid-set and for staying under the free-tier rate limits of ReccoBeats /
// GetSongBPM — a track is never looked up twice. We also cache misses (source:'none')
// so repeated failures don't hammer the APIs.
//
// Two layers: an in-memory Map (fast, survives a single session) over AsyncStorage
// (survives app restarts). Bump VERSION to invalidate the on-disk format.

const PREFIX = 'enrich:';
const VERSION = 1;

interface CacheEnvelope {
  v: number;
  r: EnrichmentResult;
}

const memo = new Map<string, EnrichmentResult>();

function parse(raw: string | null): EnrichmentResult | null {
  if (!raw) return null;
  try {
    const env = JSON.parse(raw) as CacheEnvelope;
    return env.v === VERSION ? env.r : null;
  } catch {
    return null;
  }
}

export async function getCachedEnrichment(spotifyId: string): Promise<EnrichmentResult | null> {
  const hit = memo.get(spotifyId);
  if (hit) return hit;
  try {
    const result = parse(await AsyncStorage.getItem(PREFIX + spotifyId));
    if (result) memo.set(spotifyId, result);
    return result;
  } catch {
    return null;
  }
}

export async function setCachedEnrichment(
  spotifyId: string,
  result: EnrichmentResult,
): Promise<void> {
  memo.set(spotifyId, result);
  try {
    await AsyncStorage.setItem(PREFIX + spotifyId, JSON.stringify({ v: VERSION, r: result }));
  } catch {
    // best-effort persistence; the in-memory layer still holds it this session
  }
}

/** Batch lookup for a buffer of ids. Uses the memo layer, then a single multiGet. */
export async function getCachedEnrichments(
  spotifyIds: string[],
): Promise<Map<string, EnrichmentResult>> {
  const out = new Map<string, EnrichmentResult>();
  const missing: string[] = [];
  for (const id of spotifyIds) {
    const m = memo.get(id);
    if (m) out.set(id, m);
    else missing.push(id);
  }
  if (missing.length > 0) {
    try {
      const pairs = await AsyncStorage.multiGet(missing.map((id) => PREFIX + id));
      for (const [key, raw] of pairs) {
        const result = parse(raw);
        if (!result) continue;
        const id = key.slice(PREFIX.length);
        memo.set(id, result);
        out.set(id, result);
      }
    } catch {
      // ignore read failures — callers treat absent entries as cache misses
    }
  }
  return out;
}

export async function clearEnrichmentCache(): Promise<void> {
  memo.clear();
  try {
    const keys = await AsyncStorage.getAllKeys();
    const ours = keys.filter((k) => k.startsWith(PREFIX));
    if (ours.length > 0) await AsyncStorage.multiRemove(ours);
  } catch {
    // ignore
  }
}

// --- Manual energy tags (user overrides), persisted so they survive a re-search. ---
const MANUAL_PREFIX = 'energyManual:';

export async function getManualEnergies(spotifyIds: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (spotifyIds.length === 0) return out;
  try {
    const pairs = await AsyncStorage.multiGet(spotifyIds.map((id) => MANUAL_PREFIX + id));
    for (const [key, raw] of pairs) {
      if (raw == null) continue;
      const n = Number(raw);
      if (Number.isFinite(n)) out.set(key.slice(MANUAL_PREFIX.length), n);
    }
  } catch {
    // ignore
  }
  return out;
}

export async function setManualEnergy(spotifyId: string, energy: number): Promise<void> {
  try {
    await AsyncStorage.setItem(MANUAL_PREFIX + spotifyId, String(energy));
  } catch {
    // ignore
  }
}

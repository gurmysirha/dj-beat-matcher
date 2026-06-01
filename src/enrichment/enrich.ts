import { getSongBpm } from '../api/getsongbpm';
import { getReccoBeatsFeatures, ReccoFeatures } from '../api/reccobeats';
import { getCachedEnrichments, setCachedEnrichment } from '../cache/enrichmentCache';
import { EnrichmentResult, Track } from '../types';

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

// --- Energy normalization (spec §5): one consistent 0–100 scale across sources. ---

/** ReccoBeats energy is 0–1 → 0–100. */
export function normalizeReccoEnergy(energy01?: number): number | undefined {
  return energy01 == null ? undefined : clamp(Math.round(energy01 * 100), 0, 100);
}

/** GetSongBPM has no energy; danceability (already ~0–100) is a rough proxy. */
export function deriveEnergyProxy(danceability?: number): number | undefined {
  return danceability == null ? undefined : clamp(Math.round(danceability), 0, 100);
}

function reccoToResult(f: ReccoFeatures): EnrichmentResult | null {
  const energy = normalizeReccoEnergy(f.energy01);
  if (f.bpm == null && energy == null && f.key == null) return null;
  return { bpm: f.bpm, energy, key: f.key, source: 'reccobeats' };
}

function applyResult(track: Track, r: EnrichmentResult | undefined): Track {
  if (!r) return { ...track, enrichmentSource: 'none' };
  return {
    ...track,
    bpm: r.bpm,
    energy: r.energy,
    energyApproximate: r.energyApproximate,
    key: r.key,
    enrichmentSource: r.source,
  };
}

/**
 * Enrich a buffer of tracks with BPM / energy / key.
 * Flow per spec §4d: cache → ReccoBeats (batched) → GetSongBPM (per-track, throttled) → none.
 * Every result is cached by spotifyId — including misses (source:'none') — so a track is
 * never looked up twice and we stay under free-tier rate limits.
 *
 * Returns new Track copies; never throws on per-track lookup failure (those degrade to
 * "BPM unknown", which the UI handles gracefully).
 */
export async function enrichTracks(tracks: Track[]): Promise<Track[]> {
  const ids = tracks.map((t) => t.spotifyId);
  const results = new Map<string, EnrichmentResult>(await getCachedEnrichments(ids));

  // 1–2. ReccoBeats for everything not already cached.
  const needRecco = ids.filter((id) => !results.has(id));
  if (needRecco.length > 0) {
    const recco = await getReccoBeatsFeatures(needRecco);
    for (const [id, f] of recco) {
      const r = reccoToResult(f);
      if (r) {
        results.set(id, r);
        await setCachedEnrichment(id, r);
      }
    }
  }

  // 3. GetSongBPM fallback for tracks still lacking a BPM (throttled, sequential).
  const trackById = new Map(tracks.map((t) => [t.spotifyId, t]));
  const needGsb = ids.filter((id) => {
    const r = results.get(id);
    return !r || r.bpm == null;
  });
  for (const id of needGsb) {
    const track = trackById.get(id);
    if (!track) continue;
    const prev = results.get(id); // may hold ReccoBeats energy without a BPM
    const gsb = await getSongBpm(track.artist, track.title);
    await delay(250); // be polite to the free tier

    if (!gsb) {
      if (!prev) {
        const none: EnrichmentResult = { source: 'none' };
        results.set(id, none);
        await setCachedEnrichment(id, none);
      }
      continue; // keep any partial ReccoBeats data
    }

    const energy = prev?.energy ?? deriveEnergyProxy(gsb.danceability);
    const merged: EnrichmentResult = {
      bpm: gsb.bpm ?? prev?.bpm,
      energy,
      // measured ReccoBeats energy is exact; a danceability-derived value is approximate
      energyApproximate: prev?.energy != null ? prev.energyApproximate : energy != null,
      key: gsb.key ?? prev?.key,
      source: gsb.bpm != null ? 'getsongbpm' : prev?.source ?? 'getsongbpm',
    };
    results.set(id, merged);
    await setCachedEnrichment(id, merged);
  }

  // 4. Anything still unresolved → cache an explicit miss.
  for (const id of ids) {
    if (!results.has(id)) {
      const none: EnrichmentResult = { source: 'none' };
      results.set(id, none);
      await setCachedEnrichment(id, none);
    }
  }

  return tracks.map((t) => applyResult(t, results.get(t.spotifyId)));
}

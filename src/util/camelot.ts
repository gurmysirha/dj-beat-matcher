import { Camelot } from '../types';

// Camelot wheel conversions. DJs use Camelot codes (1A–12A minor, 1B–12B major)
// for harmonic mixing.

// Indexed by pitch class 0..11 (0 = C, 1 = C#/Db, ... 11 = B).
const MAJOR_CAMELOT = ['8B', '3B', '10B', '5B', '12B', '7B', '2B', '9B', '4B', '11B', '6B', '1B'];
const MINOR_CAMELOT = ['5A', '12A', '7A', '2A', '9A', '4A', '11A', '6A', '1A', '8A', '3A', '10A'];

/** Spotify-style key (0–11 pitch class, -1 = none) + mode (1 major, 0 minor) → Camelot. */
export function spotifyKeyToCamelot(key?: number, mode?: number): Camelot | undefined {
  if (key == null || key < 0 || key > 11 || mode == null) return undefined;
  return mode === 1 ? MAJOR_CAMELOT[key] : MINOR_CAMELOT[key];
}

/** GetSongBPM `open_key` (Open Key notation, e.g. "1d", "4m") → Camelot (e.g. "8B", "11A").
 *  Open Key 1d = C major = Camelot 8B; 1m = A minor = Camelot 8A. */
export function openKeyToCamelot(openKey?: string): Camelot | undefined {
  if (!openKey) return undefined;
  const m = openKey.trim().toLowerCase().match(/^(\d{1,2})([dm])$/);
  if (!m) return undefined;
  const n = Number(m[1]);
  if (n < 1 || n > 12) return undefined;
  const camelotNum = ((n + 6) % 12) + 1;
  return `${camelotNum}${m[2] === 'd' ? 'B' : 'A'}`;
}

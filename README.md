# DJ Beat Matcher

A phone app that suggests the next tracks to play, filtered by **genre, BPM, and energy**, ordered by **closest-BPM match** and/or **popularity**. Selection only — no playback or mixing. Built for DJs on a budget who play from Spotify-connected gear.

**Stack:** React Native + Expo (SDK 56) + TypeScript.

---

## How it works

1. You set three filters — genre, a target BPM (± tolerance), and (optionally) an energy band.
2. The app searches **Spotify** for matching tracks (10 per call, paged via `offset`).
3. Each result is enriched with **BPM + energy** from **ReccoBeats**, falling back to **GetSongBPM** (which also supplies the **Camelot key**), because Spotify no longer exposes audio features.
4. Results are filtered to your band, sorted by closest BPM (then popularity) or by popularity, and shown **10 at a time**. "Next 10" pages indefinitely.
5. Tracks that can't be enriched still appear, flagged **"BPM unknown"**, and you can **tap to set energy by ear**.

Enrichment is cached on-device by Spotify track id (a track is never looked up twice), which keeps things fast mid-set and under the free-tier rate limits.

---

## ⚠️ API reality (verified May 2026 — these shaped the design)

| Fact | Impact |
|------|--------|
| Spotify `audio-features` / `audio-analysis` are **deprecated** (Nov 2024), 403 for new apps | BPM/energy come from ReccoBeats + GetSongBPM, never Spotify |
| Spotify search `limit` max is now **10**, default **5** (Feb 2026 Dev-Mode change) | Matches the "10 at a time" UX; we page with `offset` |
| Spotify **`popularity` was removed** from the track object (Feb 2026, *not* reverted in March) | "Most popular" sort uses a **proxy from search-relevance rank**, labeled approximate. `popularity` stays optional in the model and would light up under Extended Quota |
| Spotify **`GET /artists` batch** removed (Feb 2026); artist `genres` still available | Genres fetched one artist at a time via `GET /artists/{id}`, cached |
| ReccoBeats returns **no musical key** | Camelot key comes only from GetSongBPM |
| GetSongBPM backlink is **mandatory** | A visible GetSongBPM.com link is built into the app footer — do not remove it |

Coverage will **not** be 100%. Missing data is expected and handled gracefully (labeled, not errored).

---

## Setup

### 0. Prerequisites
- **Node 22 LTS** (or 24 LTS). Expo SDK 56 does not officially support odd/non-LTS Node (e.g. 23.x) — Metro may misbehave. Check with `node -v`.
- A free **Spotify developer app** (Client ID + Secret): <https://developer.spotify.com/dashboard>
- A free **GetSongBPM API key**: <https://getsongbpm.com/api>
- A free **Cloudflare** account (for the token proxy).

### 1. Deploy the token proxy
The Spotify *secret* must never ship in the app bundle, so a tiny Cloudflare Worker mints tokens for the app. Full steps in [`server/README.md`](server/README.md). In short:
```sh
cd server
npm install
npx wrangler login
npx wrangler secret put SPOTIFY_CLIENT_ID
npx wrangler secret put SPOTIFY_CLIENT_SECRET
npm run deploy        # prints https://dj-token-proxy.<you>.workers.dev
```

### 2. Configure the app
```sh
cp .env.example .env
```
Fill in:
```
EXPO_PUBLIC_TOKEN_PROXY_URL=https://dj-token-proxy.<you>.workers.dev
EXPO_PUBLIC_GETSONGBPM_KEY=your_getsongbpm_key
```
> `EXPO_PUBLIC_*` values are inlined into the bundle and visible to users. That's fine for the proxy URL and the (free, backlink-gated) GetSongBPM key — but never put the Spotify secret here.

### 3. Run
```sh
npm install
npx expo start -c      # -c clears the cache so new .env values are picked up
```
Open in **Expo Go** on your phone (scan the QR), or press `i` / `a` for a simulator.

> Testing the proxy locally with `wrangler dev`? Use your machine's **LAN IP** (not `localhost`) in `EXPO_PUBLIC_TOKEN_PROXY_URL` so your phone can reach it.

---

## Project structure

```
App.tsx                      # SafeAreaProvider + AppProvider + screen switch
src/
  config.ts                  # env, endpoints, tunables, genre seeds, defaults
  types.ts                   # Track, FilterCriteria, EnrichmentResult
  theme.ts                   # dark theme tokens
  api/
    spotifyAuth.ts           # token from proxy, cached, single-flight refresh
    spotify.ts               # search (offset paging) + per-artist genres + popularity proxy
    reccobeats.ts            # batched audio-features by Spotify id (throttled)
    getsongbpm.ts            # fallback lookup by artist + title
  cache/enrichmentCache.ts   # AsyncStorage cache by spotifyId (+ manual energy tags)
  enrichment/enrich.ts       # cache → ReccoBeats → GetSongBPM → none; energy normalization
  logic/filterSort.ts        # pure match → sort → page (spec §6)
  util/camelot.ts            # key → Camelot conversions
  store/AppStore.tsx         # orchestration: search/enrich buffer, paging, prefetch
  components/                # Backlink, GenreChips, LabeledSlider, SegmentedToggle,
                             # Stepper, TrackCard, EnergyTagModal
  screens/                   # FiltersScreen, ResultsScreen
server/                      # Cloudflare Worker token proxy
```

---

## Notes & possible next steps
- **Energy is approximate.** ReccoBeats energy is measured (0–1 → 0–100); GetSongBPM has none, so we proxy from danceability (marked `≈`). Manual tags always win and persist on-device. This is a feature — many DJs trust their ear.
- **Genre matching is lenient.** Spotify often returns empty artist-genre arrays; since the search is already genre-seeded, empty-genre tracks are kept rather than wrongly dropped.
- **Real popularity** would require Spotify Extended Quota Mode (needs an established app + approval). The model already supports it.
- No unit tests yet — the pure logic in `logic/filterSort.ts` and `util/camelot.ts` is a good first target (e.g. `jest-expo`).

## Attribution
- Tempo & key data from **[GetSongBPM.com](https://getsongbpm.com)** (backlink required).
- Audio features by **[ReccoBeats](https://reccobeats.com)**.
- Catalog, search & artwork from **Spotify**.

# DJ Beat Matcher — Spotify token proxy

A ~70-line Cloudflare Worker that holds your Spotify **client secret** and returns
short-lived [Client-Credentials](https://developer.spotify.com/documentation/web-api/tutorials/client-credentials-flow)
access tokens. The app calls this, then talks to Spotify directly. The secret never
ships in the app bundle.

## One-time setup

1. **Create a Spotify app** at <https://developer.spotify.com/dashboard> and copy the
   **Client ID** and **Client Secret**.
2. **Install deps & log in to Cloudflare** (free account is fine):
   ```sh
   cd server
   npm install
   npx wrangler login
   ```
3. **Store the secrets** (these are encrypted by Cloudflare, never committed):
   ```sh
   npx wrangler secret put SPOTIFY_CLIENT_ID
   npx wrangler secret put SPOTIFY_CLIENT_SECRET
   ```
4. **Deploy**:
   ```sh
   npm run deploy
   ```
   Wrangler prints a URL like `https://dj-token-proxy.<you>.workers.dev`.
5. **Point the app at it** — put that URL in the app's `.env`:
   ```
   EXPO_PUBLIC_TOKEN_PROXY_URL=https://dj-token-proxy.<you>.workers.dev
   ```

## Test it

```sh
curl https://dj-token-proxy.<you>.workers.dev
# => {"access_token":"BQ...","token_type":"Bearer","expires_in":3600}
```

## Local dev

```sh
npx wrangler dev
```
Then set `EXPO_PUBLIC_TOKEN_PROXY_URL=http://localhost:8787` (use your machine's LAN IP
instead of `localhost` when testing on a physical phone).

## Notes
- The Worker caches the token in-memory per isolate, so Spotify's token endpoint is
  hit at most once per hour per isolate.
- CORS is open (`*`) because the minted token is read-only and short-lived. If you
  later want to lock it down, restrict `Access-Control-Allow-Origin` to your app's origin.
- Prefer Vercel/Netlify? The same ~30 lines of `mintToken` logic drop into a serverless
  function handler — only the request/response wrapper changes.

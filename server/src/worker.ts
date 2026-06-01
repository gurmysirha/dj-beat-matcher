// Spotify token proxy — Cloudflare Worker.
//
// Holds the Spotify client id/secret (as Wrangler secrets) and mints short-lived
// Client-Credentials access tokens. The mobile app fetches a token from here and
// then calls the Spotify Web API directly. The *secret* never leaves the Worker;
// the minted app token is low-risk (read-only public catalog, ~1h lifetime).
//
// Deploy: see server/README.md.

export interface Env {
  SPOTIFY_CLIENT_ID: string;
  SPOTIFY_CLIENT_SECRET: string;
}

interface CachedToken {
  token: string;
  type: string;
  expiresAt: number; // epoch ms
}

// Module-scope cache: persists across requests handled by the same Worker isolate,
// so we hit Spotify's token endpoint at most once per hour per isolate.
let cached: CachedToken | null = null;

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS },
  });
}

async function mintToken(env: Env): Promise<CachedToken> {
  const now = Date.now();
  if (cached && cached.expiresAt - 60_000 > now) return cached; // 60s safety margin

  const basic = btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`);
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!res.ok) {
    throw new Error(`Spotify token endpoint returned ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as {
    access_token: string;
    token_type: string;
    expires_in: number;
  };

  cached = {
    token: data.access_token,
    type: data.token_type,
    expiresAt: now + data.expires_in * 1000,
  };
  return cached;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS });
    }
    if (request.method !== 'GET') {
      return json({ error: 'Method Not Allowed' }, 405);
    }
    if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET) {
      return json(
        { error: 'Worker is missing SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET secrets' },
        500,
      );
    }

    try {
      const t = await mintToken(env);
      const expiresIn = Math.max(0, Math.floor((t.expiresAt - Date.now()) / 1000));
      return json({ access_token: t.token, token_type: t.type, expires_in: expiresIn }, 200);
    } catch (e) {
      return json({ error: (e as Error).message }, 502);
    }
  },
};

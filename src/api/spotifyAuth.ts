import { TOKEN_PROXY_URL, isSpotifyConfigured } from '../config';

// Spotify Client-Credentials token, obtained from our token proxy (never the secret).
// Cached in memory and refreshed shortly before expiry. Concurrent callers share a
// single in-flight refresh ("single-flight") so we never stampede the proxy.

interface TokenState {
  token: string;
  expiresAt: number; // epoch ms
}

let state: TokenState | null = null;
let pending: Promise<string> | null = null;

async function fetchToken(): Promise<string> {
  if (!isSpotifyConfigured()) {
    throw new Error(
      'Spotify token proxy not configured. Set EXPO_PUBLIC_TOKEN_PROXY_URL in .env (see server/README.md).',
    );
  }
  const res = await fetch(TOKEN_PROXY_URL);
  if (!res.ok) {
    throw new Error(`Token proxy returned ${res.status}: ${await res.text().catch(() => '')}`);
  }
  const data = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!data.access_token) {
    throw new Error(`Token proxy error: ${data.error ?? 'no access_token in response'}`);
  }
  state = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return state.token;
}

export async function getAccessToken(forceRefresh = false): Promise<string> {
  const now = Date.now();
  if (!forceRefresh && state && state.expiresAt - 60_000 > now) {
    return state.token;
  }
  if (!pending) {
    pending = fetchToken().finally(() => {
      pending = null;
    });
  }
  return pending;
}

export function clearToken(): void {
  state = null;
}

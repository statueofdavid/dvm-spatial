import { Env, NodeTelemetry } from '../utils/types';
import { edgeWarmCache } from '../utils/cache';

export async function fetchStackOverflow(env: Env): Promise<NodeTelemetry> {
  const t0 = Date.now();
  const cached = edgeWarmCache.stackoverflow;
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.payload, latencyMs: Date.now() - t0 };
  }

  const params = new URLSearchParams({ site: 'stackoverflow', filter: 'default' });
  if (env.STACKOVERFLOW_TOKEN) {
    params.set('key', env.STACKOVERFLOW_TOKEN);
  }

  const res = await fetch(`https://api.stackexchange.com/2.3/users/6732430?${params.toString()}`, {
    headers: {
      'User-Agent': 'dvm-spatial-uplink/1.0 (+https://declared.space)',
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    if (cached) {
      return {
        ...cached.payload,
        sub: `${cached.payload.sub} (Cached · Upstream ${res.status})`,
        latencyMs: Date.now() - t0,
      };
    }
    return {
      status: 'ERROR',
      code: res.status,
      auth: env.STACKOVERFLOW_TOKEN ? 'EDGE_TOKEN' : 'EDGE_PUBLIC',
      timestamp: 0,
      latencyMs: Date.now() - t0,
    };
  }

  const json: any = await res.json();
  const user = json?.items?.[0];
  if (!user) {
    return { status: 'ERROR', code: 404, auth: 'EDGE_TOKEN', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const badges = user.badge_counts || { gold: 0, silver: 0, bronze: 0 };
  const backoffMs = (json.backoff ? Number(json.backoff) + 5 : 900) * 1000;

  const payload: NodeTelemetry = {
    status: 'ONLINE',
    code: 200,
    auth: env.STACKOVERFLOW_TOKEN ? 'EDGE_TOKEN' : 'EDGE_PUBLIC',
    timestamp: 0,
    main: `${Number(user.reputation || 0).toLocaleString()} Reputation`,
    sub: `Badges: ${badges.gold}G · ${badges.silver}S · ${badges.bronze}B`,
    meta: user.reputation || 0,
    latencyMs: 0,
  };

  edgeWarmCache.stackoverflow = {
    expiresAt: Date.now() + Math.max(backoffMs, 15 * 60 * 1000),
    payload,
  };

  return { ...payload, latencyMs: Date.now() - t0 };
}
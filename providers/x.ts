import { Env, NodeTelemetry, PublicVoiceItem } from '../utils/types';
import { edgeWarmCache, safeTimestamp } from '../utils/cache';

export async function fetchPersonalX(env: Env): Promise<NodeTelemetry> {
  const t0 = Date.now();
  if (!env.X_BEARER_TOKEN) {
    return {
      status: 'UNCONFIGURED',
      code: 0,
      auth: 'MISSING_SECRET',
      timestamp: 0,
      main: '@StatueOfDavid',
      sub: 'View Profile on X',
      latencyMs: 0,
    };
  }

  const cached = edgeWarmCache.twitter;
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.payload, latencyMs: Date.now() - t0 };
  }

  const xHeaders = { Authorization: `Bearer ${env.X_BEARER_TOKEN}` };
  let userId = edgeWarmCache.twitterUserId?.payload as string | undefined;
  let followersCount = edgeWarmCache.twitterFollowers?.payload as number | undefined;

  if (!userId) {
    const userRes = await fetch('https://api.x.com/2/users/by/username/StatueOfDavid?user.fields=public_metrics', {
      headers: xHeaders,
    });
    if (!userRes.ok) {
      return { status: 'ERROR', code: userRes.status, auth: 'EDGE_TOKEN', timestamp: 0, latencyMs: Date.now() - t0 };
    }
    const userJson: any = await userRes.json();
    userId = userJson?.data?.id;
    followersCount = userJson?.data?.public_metrics?.followers_count ?? 0;
    if (userId) {
      edgeWarmCache.twitterUserId = { expiresAt: Date.now() + 24 * 60 * 60 * 1000, payload: userId };
      edgeWarmCache.twitterFollowers = { expiresAt: Date.now() + 24 * 60 * 60 * 1000, payload: followersCount };
    }
  }

  const tweetsRes = await fetch(
    `https://api.x.com/2/users/${userId}/tweets?max_results=5&exclude=retweets,replies&tweet.fields=created_at,public_metrics`,
    { headers: xHeaders }
  );
  const tweetsJson: any = tweetsRes.ok ? await tweetsRes.json() : {};
  const latest = tweetsJson?.data?.[0];

  const payload: NodeTelemetry = {
    status: 'ONLINE',
    code: 200,
    auth: 'EDGE_TOKEN',
    timestamp: safeTimestamp(latest?.created_at),
    main: latest?.text ? latest.text.slice(0, 120) : '@StatueOfDavid Active',
    sub: `${followersCount ?? 0} Followers`,
    meta: latest?.public_metrics?.like_count ?? 0,
    latencyMs: 0,
  };

  edgeWarmCache.twitter = { expiresAt: Date.now() + 30 * 60 * 1000, payload };
  return { ...payload, latencyMs: Date.now() - t0 };
}

export async function fetchPublicX(env: Env): Promise<{ status: 'ONLINE' | 'UNCONFIGURED' | 'ERROR'; items: PublicVoiceItem[] }> {
  if (!env.X_BEARER_TOKEN) return { status: 'UNCONFIGURED', items: [] };

  const cached = edgeWarmCache.panopticonX;
  if (cached && cached.expiresAt > Date.now()) {
    return { status: 'ONLINE', items: cached.payload };
  }

  const query = '(cloudflare OR "spatial computing" OR webgpu OR typescript) -is:retweet lang:en';
  const res = await fetch(
    `https://api.x.com/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=10&tweet.fields=created_at,public_metrics&expansions=author_id&user.fields=name,username`,
    { headers: { Authorization: `Bearer ${env.X_BEARER_TOKEN}` } }
  );
  if (!res.ok) return { status: 'ERROR', items: [] };

  const json: any = await res.json();
  const usersById = new Map<string, any>((json?.includes?.users || []).map((u: any) => [u.id, u]));
  const items: PublicVoiceItem[] = (json?.data || []).slice(0, 5).map((t: any, idx: number) => {
    const u = usersById.get(t.author_id);
    const username = u?.username || 'x';
    return {
      id: `x-${t.id}`,
      source: 'x',
      author: u?.name || username,
      handle: `@${username}`,
      body: t.text.slice(0, 260),
      url: `https://x.com/${username}/status/${t.id}`,
      timestamp: safeTimestamp(t.created_at),
      score: t.public_metrics?.like_count ?? 0,
      replies: t.public_metrics?.reply_count ?? 0,
      featured: idx === 0,
    };
  });

  edgeWarmCache.panopticonX = { expiresAt: Date.now() + 45 * 60 * 1000, payload: items };
  return { status: 'ONLINE', items };
}
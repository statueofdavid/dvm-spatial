import { NodeTelemetry, PublicVoiceItem } from '../utils/types';
import { safeTimestamp } from '../utils/cache';

export async function fetchPersonalMastodon(): Promise<NodeTelemetry> {
  const t0 = Date.now();
  const instance = 'https://mastodon.social';
  const acct = 'statueofdavid';

  const lookupRes = await fetch(
    `${instance}/api/v1/accounts/lookup?acct=${encodeURIComponent(acct)}`,
    { headers: { 'User-Agent': 'declared-space-uplink' } }
  );
  if (!lookupRes.ok) {
    return { status: 'ERROR', code: lookupRes.status, auth: 'EDGE_ACTIVITYPUB', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const account: any = await lookupRes.json();
  const statusesRes = await fetch(
    `${instance}/api/v1/accounts/${account.id}/statuses?limit=1&exclude_replies=true&exclude_reblogs=true`,
    { headers: { 'User-Agent': 'declared-space-uplink' } }
  );
  const statuses: any[] = statusesRes.ok ? await statusesRes.json() : [];
  const latest = statuses[0];
  const plainText = latest?.content ? latest.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';

  return {
    status: 'ONLINE',
    code: 200,
    auth: 'EDGE_ACTIVITYPUB',
    timestamp: safeTimestamp(latest?.created_at),
    main: plainText ? plainText.slice(0, 120) : `@${acct}@mastodon.social`,
    sub: `${account.followers_count ?? 0} Followers · ${account.statuses_count ?? 0} Posts`,
    meta: account.statuses_count ?? 0,
    latencyMs: Date.now() - t0,
  };
}

export async function fetchPublicMastodon(): Promise<{ ok: boolean; items: PublicVoiceItem[] }> {
  const res = await fetch('https://mastodon.social/api/v1/trends/statuses?limit=6', {
    headers: { 'User-Agent': 'declared-space-panopticon' },
  });
  if (!res.ok) return { ok: false, items: [] };

  const statuses: any[] = await res.json();
  const items: PublicVoiceItem[] = [];

  statuses.forEach((st: any, idx: number) => {
    const plain = st?.content ? st.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
    if (!plain) return;
    items.push({
      id: `masto-${st.id}`,
      source: 'mastodon',
      author: st.account?.display_name || st.account?.username || 'Fediverse',
      handle: `@${st.account?.acct || 'mastodon.social'}`,
      body: plain.slice(0, 260),
      url: st.url,
      timestamp: safeTimestamp(st.created_at),
      score: st.favourites_count ?? 0,
      replies: st.replies_count ?? 0,
      featured: idx === 0,
    });
  });

  return { ok: true, items };
}
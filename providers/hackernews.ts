import { NodeTelemetry, PublicVoiceItem } from '../utils/types';

export async function fetchPersonalHackerNews(): Promise<NodeTelemetry> {
  const t0 = Date.now();
  const hnUser = 'sodvm';
  const userRes = await fetch(`https://hacker-news.firebaseio.com/v0/user/${hnUser}.json`);
  if (!userRes.ok) {
    return { status: 'ERROR', code: userRes.status, auth: 'EDGE_FIREBASE', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const user: any = await userRes.json();
  if (!user) {
    return { status: 'ERROR', code: 404, auth: 'EDGE_FIREBASE', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const latestId = user.submitted?.[0];
  let latestItem: any = null;
  if (latestId) {
    const itemRes = await fetch(`https://hacker-news.firebaseio.com/v0/item/${latestId}.json`);
    if (itemRes.ok) latestItem = await itemRes.json();
  }

  return {
    status: 'ONLINE',
    code: 200,
    auth: 'EDGE_FIREBASE',
    timestamp: latestItem?.time ? latestItem.time * 1000 : 0,
    main: latestItem?.title || (latestItem?.text ? latestItem.text.replace(/<[^>]+>/g, ' ').slice(0, 100) : `${user.karma ?? 0} Karma`),
    sub: `${Number(user.karma ?? 0).toLocaleString()} Karma · ${user.submitted?.length ?? 0} Submissions`,
    meta: user.karma ?? 0,
    latencyMs: Date.now() - t0,
  };
}

export async function fetchPublicHackerNews(): Promise<{ ok: boolean; items: PublicVoiceItem[] }> {
  const idsRes = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
  if (!idsRes.ok) return { ok: false, items: [] };

  const ids: number[] = (await idsRes.json()).slice(0, 6);
  const stories = await Promise.all(
    ids.map(async (id) => {
      const r = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
      return r.ok ? r.json() : null;
    })
  );

  const items: PublicVoiceItem[] = [];
  stories.forEach((s: any, idx) => {
    if (!s?.title) return;
    let host = 'news.ycombinator.com';
    if (s.url) {
      try {
        host = new URL(s.url).hostname.replace(/^www\./, '');
      } catch {
        host = 'news.ycombinator.com';
      }
    }
    items.push({
      id: `hn-${s.id}`,
      source: 'hackernews',
      author: s.by || 'hn',
      handle: `@${s.by || 'hn'}`,
      title: s.title,
      body: host,
      url: `https://news.ycombinator.com/item?id=${s.id}`,
      timestamp: s.time ? s.time * 1000 : Date.now(),
      score: s.score ?? 0,
      replies: s.descendants ?? 0,
      featured: idx === 0,
    });
  });

  return { ok: true, items };
}
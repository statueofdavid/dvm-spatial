import { NodeTelemetry, PublicVoiceItem } from '../utils/types';
import { safeTimestamp } from '../utils/cache';

export async function fetchPersonalBluesky(): Promise<NodeTelemetry> {
  const t0 = Date.now();
  const actor = 'sodvm.bsky.social';
  const res = await fetch(
    `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(actor)}&limit=5&filter=posts_no_replies`,
    { headers: { 'User-Agent': 'declared-space-uplink' } }
  );
  if (!res.ok) {
    return { status: 'ERROR', code: res.status, auth: 'EDGE_ATPROTO', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const json: any = await res.json();
  const post = json?.feed?.[0]?.post;
  const record = post?.record;

  return {
    status: 'ONLINE',
    code: 200,
    auth: 'EDGE_ATPROTO',
    timestamp: safeTimestamp(record?.createdAt),
    main: record?.text ? record.text.slice(0, 120) : `@${actor} Online`,
    sub: post ? `${post.likeCount ?? 0} Likes · ${post.repostCount ?? 0} Reposts` : `@${actor}`,
    meta: post?.likeCount ?? 0,
    latencyMs: Date.now() - t0,
  };
}

export async function fetchPublicBluesky(): Promise<{ ok: boolean; items: PublicVoiceItem[] }> {
  const feedUri = 'at://did:plc:z72i7hdynmk6r22z27h6tvur/app.bsky.feed.generator/whats-hot';
  const res = await fetch(
    `https://public.api.bsky.app/xrpc/app.bsky.feed.getFeed?feed=${encodeURIComponent(feedUri)}&limit=6`,
    { headers: { 'User-Agent': 'declared-space-panopticon' } }
  );
  if (!res.ok) return { ok: false, items: [] };

  const json: any = await res.json();
  const items: PublicVoiceItem[] = [];

  (json?.feed || []).forEach((entry: any, idx: number) => {
    const post = entry?.post;
    const text = post?.record?.text;
    if (!text) return;
    const handle = post.author?.handle || 'bsky.social';
    const rkey = post.uri?.split('/').pop();
    items.push({
      id: `bsky-${post.cid}`,
      source: 'bluesky',
      author: post.author?.displayName || handle,
      handle: `@${handle}`,
      body: text.slice(0, 260),
      url: rkey ? `https://bsky.app/profile/${handle}/post/${rkey}` : `https://bsky.app/profile/${handle}`,
      timestamp: safeTimestamp(post.record?.createdAt),
      score: post.likeCount ?? 0,
      replies: post.replyCount ?? 0,
      featured: idx === 0,
    });
  });

  return { ok: true, items };
}
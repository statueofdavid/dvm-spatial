import { NodeTelemetry } from '../utils/types';
import { safeTimestamp } from '../utils/cache';

export async function fetchDevTo(): Promise<NodeTelemetry | null> {
  const t0 = Date.now();
  const res = await fetch('https://dev.to/api/articles?username=statueofdavid', {
    headers: { 'User-Agent': 'declared-space-uplink' },
  });
  if (!res.ok) {
    return { status: 'ERROR', code: res.status, timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const posts: any[] = await res.json();
  if (posts.length === 0) return null;

  return {
    status: 'ONLINE',
    code: 200,
    auth: 'EDGE_PUBLIC',
    timestamp: safeTimestamp(posts[0].published_at),
    main: posts[0].title,
    sub: posts[0].tag_list?.map((t: string) => `#${t}`).join(' ') || 'Technical Essay',
    meta: posts[0].public_reactions_count,
    latencyMs: Date.now() - t0,
  };
}
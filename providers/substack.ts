import { NodeTelemetry } from '../utils/types';
import { safeTimestamp } from '../utils/cache';

export async function fetchSubstack(): Promise<NodeTelemetry> {
  const t0 = Date.now();
  const res = await fetch('https://sodvm.substack.com/feed', {
    headers: { 'User-Agent': 'declared-space-uplink' },
  });
  if (!res.ok) {
    return { status: 'ERROR', code: res.status, timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const xml = await res.text();
  const titleMatch =
    xml.match(/<item>[\s\S]*?<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/i) ||
    xml.match(/<item>[\s\S]*?<title[^>]*>([\s\S]*?)<\/title>/i);
  const dateMatch = xml.match(/<item>[\s\S]*?<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);

  return {
    status: 'ONLINE',
    code: 200,
    auth: 'EDGE_RSS',
    timestamp: safeTimestamp(dateMatch?.[1]),
    main: titleMatch
      ? titleMatch[1].replace('<![CDATA[', '').replace(']]>', '').trim()
      : 'Latest Dispatch on @sodvm',
    sub: 'substack.com/@sodvm',
    latencyMs: Date.now() - t0,
  };
}
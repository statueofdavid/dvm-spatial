import { NodeTelemetry } from '../utils/types';
import { edgeWarmCache, safeTimestamp } from '../utils/cache';

export async function fetchYouTube(): Promise<NodeTelemetry> {
  const t0 = Date.now();
  let channelId = edgeWarmCache.youtubeChannelId?.payload as string | undefined;

  if (!channelId) {
    const handleRes = await fetch('https://www.youtube.com/@statueofdvm', {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; declared-space-uplink/1.0)' },
    });
    if (handleRes.ok) {
      const html = await handleRes.text();
      const match =
        html.match(/channel_id=(UC[a-zA-Z0-9_-]{22})/) ||
        html.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/);
      if (match?.[1]) {
        channelId = match[1];
        edgeWarmCache.youtubeChannelId = {
          expiresAt: Date.now() + 24 * 60 * 60 * 1000,
          payload: channelId,
        };
      }
    }
  }

  if (!channelId) {
    return { status: 'ERROR', code: 404, auth: 'EDGE_RSS', timestamp: 0, main: 'Channel ID unresolved', latencyMs: Date.now() - t0 };
  }

  const feedRes = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, {
    headers: { 'User-Agent': 'declared-space-uplink' },
  });
  if (!feedRes.ok) {
    return { status: 'ERROR', code: feedRes.status, auth: 'EDGE_RSS', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const xml = await feedRes.text();
  const titleMatch = xml.match(/<entry>[\s\S]*?<title>([\s\S]*?)<\/title>/i);
  const publishedMatch = xml.match(/<entry>[\s\S]*?<published>([\s\S]*?)<\/published>/i);

  return {
    status: 'ONLINE',
    code: 200,
    auth: 'EDGE_RSS',
    timestamp: safeTimestamp(publishedMatch?.[1]),
    main: titleMatch ? titleMatch[1].trim() : 'YouTube Channel Active',
    sub: 'youtube.com/@statueofdvm',
    latencyMs: Date.now() - t0,
  };
}
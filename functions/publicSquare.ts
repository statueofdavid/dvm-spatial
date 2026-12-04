import { PagesContext, PublicSource, PublicVoiceItem } from '../utils/types';
import { fetchPublicHackerNews } from '../providers/hackernews';
import { fetchPublicBluesky } from '../providers/bluesky';
import { fetchPublicMastodon } from '../providers/mastodon';
import { fetchPublicX } from '../providers/x';

export const onRequestGet = async (context: PagesContext): Promise<Response> => {
  const startedAt = Date.now();
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    'X-Robots-Tag': 'noindex, nofollow',
  };

  const [hnRes, bskyRes, mastoRes, xRes] = await Promise.allSettled([
    fetchPublicHackerNews(),
    fetchPublicBluesky(),
    fetchPublicMastodon(),
    fetchPublicX(context.env),
  ]);

  const sources: Record<PublicSource, 'ONLINE' | 'UNCONFIGURED' | 'ERROR'> = {
    hackernews: hnRes.status === 'fulfilled' && hnRes.value.ok ? 'ONLINE' : 'ERROR',
    bluesky: bskyRes.status === 'fulfilled' && bskyRes.value.ok ? 'ONLINE' : 'ERROR',
    mastodon: mastoRes.status === 'fulfilled' && mastoRes.value.ok ? 'ONLINE' : 'ERROR',
    x: xRes.status === 'fulfilled' ? xRes.value.status : 'ERROR',
  };

  const items: PublicVoiceItem[] = [
    ...(hnRes.status === 'fulfilled' ? hnRes.value.items : []),
    ...(bskyRes.status === 'fulfilled' ? bskyRes.value.items : []),
    ...(mastoRes.status === 'fulfilled' ? mastoRes.value.items : []),
    ...(xRes.status === 'fulfilled' ? xRes.value.items : []),
  ].sort((a, b) => b.timestamp - a.timestamp);

  return new Response(
    JSON.stringify({
      generatedAt: Date.now(),
      durationMs: Date.now() - startedAt,
      sources,
      items,
    }),
    { status: 200, headers }
  );
};
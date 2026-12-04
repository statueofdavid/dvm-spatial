import { PagesContext, NodeTelemetry } from '../utils/types';
import { fetchGitHub } from '../providers/github';
import { fetchDevTo } from '../providers/devto';
import { fetchSubstack } from '../providers/substack';
import { fetchSteam } from '../providers/steam';
import { fetchMonkeytype } from '../providers/monkeytype';
import { fetchStackOverflow } from '../providers/stackoverflow';
import { fetchLeetCode } from '../providers/leetcode';
import { fetchGitLab } from '../providers/gitlab';
import { fetchDuolingo } from '../providers/duolingo';
import { fetchPersonalBluesky } from '../providers/bluesky';
import { fetchPersonalMastodon } from '../providers/mastodon';
import { fetchPersonalHackerNews } from '../providers/hackernews';
import { fetchYouTube } from '../providers/youtube';
import { fetchPersonalX } from '../providers/x';

export const onRequestGet = async (context: PagesContext): Promise<Response> => {
  const startedAt = Date.now();
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    'X-Robots-Tag': 'noindex, nofollow',
  };

  const entries: Array<[string, Promise<NodeTelemetry | null>]> = [
    ['github', fetchGitHub(context.env)],
    ['devto', fetchDevTo()],
    ['substack', fetchSubstack()],
    ['steam', fetchSteam(context.env)],
    ['monkeytype', fetchMonkeytype(context.env)],
    ['stackoverflow', fetchStackOverflow(context.env)],
    ['leetcode', fetchLeetCode()],
    ['gitlab', fetchGitLab()],
    ['duolingo', fetchDuolingo()],
    ['bluesky', fetchPersonalBluesky()],
    ['mastodon', fetchPersonalMastodon()],
    ['hackernews', fetchPersonalHackerNews()],
    ['youtube', fetchYouTube()],
    ['twitter', fetchPersonalX(context.env)],
  ];

  const settled = await Promise.allSettled(entries.map(([, p]) => p));
  const nodes: Record<string, NodeTelemetry> = {};

  settled.forEach((res, idx) => {
    const key = entries[idx][0];
    if (res.status === 'fulfilled' && res.value) {
      nodes[key] = res.value;
    } else if (res.status === 'rejected') {
      nodes[key] = { status: 'ERROR', code: 500, timestamp: 0, latencyMs: 0 };
    }
  });

  return new Response(
    JSON.stringify({
      source: 'EDGE_PROXY',
      generatedAt: Date.now(),
      durationMs: Date.now() - startedAt,
      nodes,
    }),
    { status: 200, headers }
  );
};
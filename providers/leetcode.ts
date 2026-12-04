import { NodeTelemetry } from '../utils/types';

export async function fetchLeetCode(): Promise<NodeTelemetry> {
  const t0 = Date.now();
  const query = `
    query getUserProfile($username: String!) {
      matchedUser(username: $username) {
        username
        submitStatsGlobal { acSubmissionNum { difficulty count } }
      }
    }
  `;

  const res = await fetch('https://leetcode.com/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Referer: 'https://leetcode.com',
      'User-Agent': 'declared-space-uplink',
    },
    body: JSON.stringify({ query, variables: { username: 'statueofdavid' } }),
  });

  if (!res.ok) {
    return { status: 'ERROR', code: res.status, auth: 'EDGE_GRAPHQL', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const json: any = await res.json();
  const stats: any[] = json?.data?.matchedUser?.submitStatsGlobal?.acSubmissionNum || [];
  if (stats.length === 0) {
    return { status: 'ERROR', code: 404, auth: 'EDGE_GRAPHQL', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const getCount = (diff: string) => stats.find((s) => s.difficulty === diff)?.count ?? 0;

  return {
    status: 'ONLINE',
    code: 200,
    auth: 'EDGE_GRAPHQL',
    timestamp: 0,
    main: `${getCount('All')} Problems Solved`,
    sub: `Easy ${getCount('Easy')} · Med ${getCount('Medium')} · Hard ${getCount('Hard')}`,
    meta: getCount('All'),
    latencyMs: Date.now() - t0,
  };
}
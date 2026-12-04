import { Env, NodeTelemetry } from '../utils/types';
import { safeTimestamp } from '../utils/cache';

export async function fetchGitHub(env: Env): Promise<NodeTelemetry | null> {
  const t0 = Date.now();
  const ghHeaders: Record<string, string> = {
    'User-Agent': 'declared-space-uplink',
    Accept: 'application/vnd.github+json',
  };
  if (env.GITHUB_TOKEN) {
    ghHeaders.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  }

  const eventsRes = await fetch('https://api.github.com/users/statueofdavid/events/public', {
    headers: ghHeaders,
  });
  if (!eventsRes.ok) {
    return { status: 'ERROR', code: eventsRes.status, timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const events: any[] = await eventsRes.json();
  const authoringTypes = new Set(['PushEvent', 'PullRequestEvent', 'CreateEvent', 'ReleaseEvent']);
  const latest =
    events.find((e) => authoringTypes.has(e.type) && e.repo) ||
    events.find((e) => e.repo) ||
    events[0];

  if (!latest) return null;

  const rolling24h = Date.now() - 86400000;
  const velocity = events.filter((e) => safeTimestamp(e.created_at) > rolling24h).length;

  const [repoRes, userRes] = await Promise.all([
    fetch(`https://api.github.com/repos/${latest.repo.name}`, { headers: ghHeaders }),
    fetch('https://api.github.com/users/statueofdavid', { headers: ghHeaders }),
  ]);
  const repo: any = repoRes.ok ? await repoRes.json() : {};
  const user: any = userRes.ok ? await userRes.json() : {};

  return {
    status: 'ONLINE',
    code: 200,
    auth: env.GITHUB_TOKEN ? 'EDGE_TOKEN' : 'EDGE_PUBLIC',
    timestamp: safeTimestamp(latest.created_at),
    main: latest.payload?.commits?.[0]?.message || latest.type.replace('Event', ''),
    sub: latest.repo.name.split('/')[1] || latest.repo.name,
    language: repo.language?.toUpperCase() || 'TYPESCRIPT',
    stars: repo.stargazers_count || 0,
    velocity,
    repos: user.public_repos || 0,
    latencyMs: Date.now() - t0,
  };
}
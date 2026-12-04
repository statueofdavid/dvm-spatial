import { NodeTelemetry } from '../utils/types';
import { safeTimestamp } from '../utils/cache';

export async function fetchGitLab(): Promise<NodeTelemetry> {
  const t0 = Date.now();
  const res = await fetch('https://gitlab.com/api/v4/users/statueofdavid/events?per_page=10', {
    headers: { 'User-Agent': 'declared-space-uplink' },
  });
  if (!res.ok) {
    return { status: 'ERROR', code: res.status, auth: 'EDGE_PUBLIC', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const events: any[] = await res.json();
  const codeEvent = events.find(
    (e) => e.push_data || e.action_name === 'pushed to' || e.action_name === 'accepted'
  );

  return {
    status: 'ONLINE',
    code: 200,
    auth: 'EDGE_PUBLIC',
    timestamp: safeTimestamp(codeEvent?.created_at),
    main: codeEvent?.push_data?.commit_title || 'GitLab Profile Active',
    sub: codeEvent?.target_type ? `Target: ${codeEvent.target_type}` : 'gitlab.com/statueofdavid',
    meta: events.length,
    latencyMs: Date.now() - t0,
  };
}
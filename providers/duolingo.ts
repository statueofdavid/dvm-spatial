import { NodeTelemetry } from '../utils/types';
import { safeTimestamp } from '../utils/cache';

export async function fetchDuolingo(): Promise<NodeTelemetry> {
  const t0 = Date.now();
  const res = await fetch('https://www.duolingo.com/2017-06-30/users?username=statueofdavid', {
    headers: { 'User-Agent': 'declared-space-uplink' },
  });
  if (!res.ok) {
    return { status: 'ERROR', code: res.status, auth: 'EDGE_PUBLIC', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const json: any = await res.json();
  const user = json?.users?.[0];
  if (!user) {
    return { status: 'ERROR', code: 404, auth: 'EDGE_PUBLIC', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const streak = user.streak ?? 0;

  return {
    status: 'ONLINE',
    code: 200,
    auth: 'EDGE_PUBLIC',
    timestamp: streak > 0 ? safeTimestamp(user.streakData?.currentStreak?.endDate) : 0,
    main: `${streak}-Day Streak · ${Number(user.totalXp || 0).toLocaleString()} XP`,
    sub: `Active Course: ${(user.learningLanguage || 'EN').toUpperCase()}`,
    meta: streak,
    latencyMs: Date.now() - t0,
  };
}
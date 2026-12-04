import { Env, NodeTelemetry } from '../utils/types';

export async function fetchMonkeytype(env: Env): Promise<NodeTelemetry> {
  const t0 = Date.now();
  if (!env.MONKEY_TYPE_TOKEN) {
    return {
      status: 'UNCONFIGURED',
      code: 0,
      auth: 'MISSING_SECRET',
      timestamp: 0,
      main: '@sandyp',
      sub: 'View Profile on Monkeytype',
      latencyMs: 0,
    };
  }

  const mtHeaders = {
    Authorization: `ApeKey ${env.MONKEY_TYPE_TOKEN}`,
    'User-Agent': 'declared-space-uplink',
  };
  const [pb60Res, streakRes] = await Promise.all([
    fetch('https://api.monkeytype.com/users/personalBests?mode=time&mode2=60', { headers: mtHeaders }),
    fetch('https://api.monkeytype.com/users/streak', { headers: mtHeaders }),
  ]);

  if (!pb60Res.ok) {
    return { status: 'ERROR', code: pb60Res.status, auth: 'EDGE_APEKEY', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const pbJson: any = await pb60Res.json();
  const streakJson: any = streakRes.ok ? await streakRes.json() : {};
  const entries: any[] = Array.isArray(pbJson?.data) ? pbJson.data : [];
  const best = entries.reduce((top, cur) => (!top || (cur.wpm || 0) > (top.wpm || 0) ? cur : top), null);
  const streak = streakJson?.data?.length ?? 0;

  return {
    status: 'ONLINE',
    code: 200,
    auth: 'EDGE_APEKEY',
    timestamp: best?.timestamp || 0,
    main: best ? `${Math.round(best.wpm)} WPM · ${Math.round(best.acc)}% ACC (60s)` : '@sandyp Telemetry Active',
    sub: `@sandyp · Streak: ${streak}d · Consistency: ${best?.consistency ? `${Math.round(best.consistency)}%` : '—'}`,
    meta: best ? Math.round(best.wpm) : 0,
    latencyMs: Date.now() - t0,
  };
}
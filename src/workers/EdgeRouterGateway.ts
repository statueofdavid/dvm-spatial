import { onRequestGet as onUplinkGet } from '../../functions/uplink';
import { onRequestGet as onPublicSquareGet } from '../../functions/publicSquare';
import { onRequestGet as onAtsRadarGet } from '../../functions/atsReader';
import { Env } from '../../utils/types';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/uplink' && request.method === 'GET') {
      return onUplinkGet({ request, env });
    }

    if (url.pathname === '/api/panopticon/publicSquare' && request.method === 'GET') {
      return onPublicSquareGet({ request, env });
    }

    if (url.pathname === '/api/admin/atsReader' && request.method === 'GET') {
      return onAtsRadarGet({ request, env });
    }

    if (url.pathname === '/api/admin/health' && request.method === 'GET') {
      const probeStart = Date.now();
      const uplinkRes = await onUplinkGet({ request, env });
      const uplinkData: Record<string, unknown> = await uplinkRes.json();

      return new Response(
        JSON.stringify({
          checkedAt: Date.now(),
          edgeDurationMs: Date.now() - probeStart,
          secretsBound: {
            GITHUB_TOKEN: Boolean(env.GITHUB_TOKEN),
            MONKEY_TYPE_TOKEN: Boolean(env.MONKEY_TYPE_TOKEN),
            STACKOVERFLOW_TOKEN: Boolean(env.STACKOVERFLOW_TOKEN),
            STEAM_TOKEN: Boolean(env.STEAM_TOKEN),
            X_BEARER_TOKEN: Boolean(env.X_BEARER_TOKEN),
          },
          nodes: uplinkData.nodes || {},
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow',
          },
        }
      );
    }

    return env.ASSETS!.fetch(request);
  },
};
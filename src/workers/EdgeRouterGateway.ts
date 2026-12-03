import { onRequestGet } from '../../functions/uplink';

interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  GITHUB_TOKEN?: string;
  MONKEY_TYPE_TOKEN?: string;
  STACKOVERFLOW_TOKEN?: string;
  STEAM_TOKEN?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/uplink' && request.method === 'GET') {
      return onRequestGet({ request, env });
    }

    if (url.pathname === '/api/admin/health' && request.method === 'GET') {
      const probeStart = Date.now();
      const uplinkRes = await onRequestGet({ request, env });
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

    return env.ASSETS.fetch(request);
  },
};
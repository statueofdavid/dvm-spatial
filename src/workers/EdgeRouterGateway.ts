import { onRequestGet } from '../../functions/uplink';

interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  GITHUB_TOKEN?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/uplink' && request.method === 'GET') {
      return onRequestGet({ request, env });
    }

    return env.ASSETS.fetch(request);
  },
};
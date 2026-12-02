interface Env {
  GITHUB_TOKEN?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

export const onRequestGet = async (context: PagesContext): Promise<Response> => {
  const startedAt = Date.now();
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    'X-Robots-Tag': 'noindex, nofollow',
  };

  const ghHeaders: Record<string, string> = {
    'User-Agent': 'declared-space-uplink',
    Accept: 'application/vnd.github+json',
  };
  if (context.env.GITHUB_TOKEN) {
    ghHeaders.Authorization = `Bearer ${context.env.GITHUB_TOKEN}`;
  }

  const results: Record<string, any> = {};

  await Promise.allSettled([
    // 1. GitHub
    (async () => {
      const t0 = Date.now();
      const eventsRes = await fetch('https://api.github.com/users/statueofdavid/events/public', {
        headers: ghHeaders,
      });
      if (!eventsRes.ok) {
        results.github = { status: 'ERROR', code: eventsRes.status, latencyMs: Date.now() - t0 };
        return;
      }
      const events: any[] = await eventsRes.json();
      const latest = events.find((e) => e.repo) || events[0];
      const rolling24h = Date.now() - 86400000;
      const velocity = events.filter((e) => new Date(e.created_at).getTime() > rolling24h).length;

      if (latest) {
        const [repoRes, userRes] = await Promise.all([
          fetch(`https://api.github.com/repos/${latest.repo.name}`, { headers: ghHeaders }),
          fetch('https://api.github.com/users/statueofdavid', { headers: ghHeaders }),
        ]);
        const repo: any = repoRes.ok ? await repoRes.json() : {};
        const user: any = userRes.ok ? await userRes.json() : {};
        const ts = latest.created_at ? new Date(latest.created_at).getTime() : Date.now();

        results.github = {
          status: 'ONLINE',
          code: 200,
          auth: context.env.GITHUB_TOKEN ? 'EDGE_TOKEN' : 'EDGE_PUBLIC',
          timestamp: ts,
          main: latest.payload?.commits?.[0]?.message || latest.type.replace('Event', ''),
          sub: latest.repo.name.split('/')[1] || latest.repo.name,
          language: repo.language?.toUpperCase() || 'TYPESCRIPT',
          stars: repo.stargazers_count || 0,
          velocity,
          repos: user.public_repos || 0,
          latencyMs: Date.now() - t0,
        };
      }
    })(),

    // 2. Dev.to
    (async () => {
      const t0 = Date.now();
      const res = await fetch('https://dev.to/api/articles?username=statueofdavid', {
        headers: { 'User-Agent': 'declared-space-uplink' },
      });
      if (!res.ok) {
        results.devto = { status: 'ERROR', code: res.status, latencyMs: Date.now() - t0 };
        return;
      }
      const posts: any[] = await res.json();
      if (posts.length > 0) {
        const ts = posts[0].published_at ? new Date(posts[0].published_at).getTime() : Date.now();
        results.devto = {
          status: 'ONLINE',
          code: 200,
          auth: 'EDGE_PUBLIC',
          timestamp: ts,
          main: posts[0].title,
          sub: posts[0].tag_list?.map((t: string) => `#${t}`).join(' ') || 'Technical Essay',
          meta: posts[0].public_reactions_count,
          latencyMs: Date.now() - t0,
        };
      }
    })(),

    // 3. Substack (@sodvm) — direct XML fetch on the edge (zero third-party CORS proxy needed)
    (async () => {
      const t0 = Date.now();
      const res = await fetch('https://sodvm.substack.com/feed', {
        headers: { 'User-Agent': 'declared-space-uplink' },
      });
      if (!res.ok) {
        results.substack = { status: 'ERROR', code: res.status, latencyMs: Date.now() - t0 };
        return;
      }
      const xml = await res.text();
      const titleMatch =
        xml.match(/<item>[\s\S]*?<title><!\[CDATA\[(.*?)\]\]><\/title>/) ||
        xml.match(/<item>[\s\S]*?<title>(.*?)<\/title>/);
      const dateMatch = xml.match(/<item>[\s\S]*?<pubDate>(.*?)<\/pubDate>/);
      const ts = dateMatch ? new Date(dateMatch[1]).getTime() : Date.now();

      results.substack = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_RSS',
        timestamp: ts,
        main: titleMatch
          ? titleMatch[1].replace('<![CDATA[', '').replace(']]>', '').trim()
          : 'Latest Dispatch on @sodvm',
        sub: 'substack.com/@sodvm',
        latencyMs: Date.now() - t0,
      };
    })(),
  ]);

  return new Response(
    JSON.stringify({
      source: 'EDGE_PROXY',
      generatedAt: Date.now(),
      durationMs: Date.now() - startedAt,
      nodes: results,
    }),
    { status: 200, headers }
  );
};
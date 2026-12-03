interface Env {
  GITHUB_TOKEN?: string;
  MONKEY_TYPE_TOKEN?: string;
  STACKOVERFLOW_TOKEN?: string;
  STEAM_TOKEN?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

const STEAM_PERSONA_STATES: Record<number, string> = {
  0: 'OFFLINE',
  1: 'ONLINE',
  2: 'BUSY',
  3: 'AWAY',
  4: 'SNOOZE',
  5: 'LOOKING TO TRADE',
  6: 'LOOKING TO PLAY',
};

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
    // 1. GitHub (Secret: GITHUB_TOKEN)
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

    // 2. Dev.to (Zero-Key Public REST)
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

    // 3. Substack (@sodvm — Zero-Key Direct Edge RSS)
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

    // 4. Steam (Secret: STEAM_TOKEN — resolves vanity URL 'dlibd' automatically)
    (async () => {
      const t0 = Date.now();
      if (!context.env.STEAM_TOKEN) {
        results.steam = { status: 'LOCKED', code: 401, auth: 'MISSING_SECRET', latencyMs: 0 };
        return;
      }
      const key = encodeURIComponent(context.env.STEAM_TOKEN);
      const vanityRes = await fetch(
        `https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${key}&vanityurl=dlibd`
      );
      if (!vanityRes.ok) {
        results.steam = { status: 'ERROR', code: vanityRes.status, auth: 'EDGE_TOKEN', latencyMs: Date.now() - t0 };
        return;
      }
      const vanityJson: any = await vanityRes.json();
      const steamId = vanityJson?.response?.steamid;
      if (!steamId) {
        results.steam = {
          status: 'ERROR',
          code: 404,
          auth: 'EDGE_TOKEN',
          main: 'Vanity ID "dlibd" unresolved',
          latencyMs: Date.now() - t0,
        };
        return;
      }

      const [summaryRes, recentRes] = await Promise.all([
        fetch(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${key}&steamids=${steamId}`),
        fetch(`https://api.steampowered.com/IPlayerService/GetRecentlyPlayedGames/v1/?key=${key}&steamid=${steamId}&count=3`),
      ]);

      if (!summaryRes.ok) {
        results.steam = { status: 'ERROR', code: summaryRes.status, auth: 'EDGE_TOKEN', latencyMs: Date.now() - t0 };
        return;
      }

      const summaryJson: any = await summaryRes.json();
      const recentJson: any = recentRes.ok ? await recentRes.json() : {};
      const player = summaryJson?.response?.players?.[0];
      const recentGames: any[] = recentJson?.response?.games || [];
      const personaState = player ? STEAM_PERSONA_STATES[player.personastate] || 'ONLINE' : 'ONLINE';
      const activeGame = player?.gameextrainfo;
      const topRecent = recentGames[0];

      results.steam = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_TOKEN',
        timestamp: player?.lastlogoff ? player.lastlogoff * 1000 : Date.now(),
        main: activeGame ? `In-Game: ${activeGame}` : `Steam ${personaState}`,
        sub: topRecent
          ? `${topRecent.name} (${Math.round((topRecent.playtime_2weeks || 0) / 60)}h / 2w)`
          : player?.personaname || 'dlibd',
        meta: recentGames.length,
        latencyMs: Date.now() - t0,
      };
    })(),

    // 5. Monkeytype (Secret: MONKEY_TYPE_TOKEN — ApeKey)
    (async () => {
      const t0 = Date.now();
      if (!context.env.MONKEY_TYPE_TOKEN) {
        results.monkeytype = { status: 'LOCKED', code: 401, auth: 'MISSING_SECRET', latencyMs: 0 };
        return;
      }
      const mtHeaders = {
        Authorization: `ApeKey ${context.env.MONKEY_TYPE_TOKEN}`,
        'User-Agent': 'declared-space-uplink',
      };
      const [pb60Res, streakRes] = await Promise.all([
        fetch('https://api.monkeytype.com/users/personalBests?mode=time&mode2=60', { headers: mtHeaders }),
        fetch('https://api.monkeytype.com/users/streak', { headers: mtHeaders }),
      ]);

      if (!pb60Res.ok) {
        results.monkeytype = { status: 'ERROR', code: pb60Res.status, auth: 'EDGE_APEKEY', latencyMs: Date.now() - t0 };
        return;
      }

      const pbJson: any = await pb60Res.json();
      const streakJson: any = streakRes.ok ? await streakRes.json() : {};
      const entries: any[] = Array.isArray(pbJson?.data) ? pbJson.data : [];
      const best = entries.reduce((top, cur) => (!top || (cur.wpm || 0) > (top.wpm || 0) ? cur : top), null);
      const streak = streakJson?.data?.length ?? 0;

      results.monkeytype = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_APEKEY',
        timestamp: best?.timestamp || Date.now(),
        main: best ? `${Math.round(best.wpm)} WPM · ${Math.round(best.acc)}% ACC (60s)` : '@sandyp Telemetry Active',
        sub: `@sandyp · Streak: ${streak}d · Consistency: ${best?.consistency ? `${Math.round(best.consistency)}%` : '—'}`,
        meta: best ? Math.round(best.wpm) : 0,
        latencyMs: Date.now() - t0,
      };
    })(),

    // 6. Stack Overflow (Secret: STACKOVERFLOW_TOKEN — user 6732430)
    (async () => {
      const t0 = Date.now();
      const params = new URLSearchParams({ site: 'stackoverflow', filter: 'default' });
      if (context.env.STACKOVERFLOW_TOKEN) {
        params.set('key', context.env.STACKOVERFLOW_TOKEN);
      }
      const res = await fetch(`https://api.stackexchange.com/2.3/users/6732430?${params.toString()}`, {
        headers: { 'User-Agent': 'declared-space-uplink' },
      });
      if (!res.ok) {
        results.stackoverflow = {
          status: 'ERROR',
          code: res.status,
          auth: context.env.STACKOVERFLOW_TOKEN ? 'EDGE_TOKEN' : 'EDGE_PUBLIC',
          latencyMs: Date.now() - t0,
        };
        return;
      }
      const json: any = await res.json();
      const user = json?.items?.[0];
      if (!user) {
        results.stackoverflow = { status: 'ERROR', code: 404, auth: 'EDGE_TOKEN', latencyMs: Date.now() - t0 };
        return;
      }
      const badges = user.badge_counts || { gold: 0, silver: 0, bronze: 0 };

      results.stackoverflow = {
        status: 'ONLINE',
        code: 200,
        auth: context.env.STACKOVERFLOW_TOKEN ? 'EDGE_TOKEN' : 'EDGE_PUBLIC',
        timestamp: user.last_access_date ? user.last_access_date * 1000 : Date.now(),
        main: `${Number(user.reputation || 0).toLocaleString()} Reputation`,
        sub: `Badges: ${badges.gold}G · ${badges.silver}S · ${badges.bronze}B`,
        meta: user.reputation || 0,
        latencyMs: Date.now() - t0,
      };
    })(),

    // 7. LeetCode (Zero-Key Public GraphQL — username 'statueofdavid')
    (async () => {
      const t0 = Date.now();
      const query = `
        query getUserProfile($username: String!) {
          matchedUser(username: $username) {
            username
            submitStatsGlobal {
              acSubmissionNum {
                difficulty
                count
              }
            }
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
        results.leetcode = { status: 'ERROR', code: res.status, auth: 'EDGE_GRAPHQL', latencyMs: Date.now() - t0 };
        return;
      }
      const json: any = await res.json();
      const stats: any[] = json?.data?.matchedUser?.submitStatsGlobal?.acSubmissionNum || [];
      if (stats.length === 0) {
        results.leetcode = { status: 'ERROR', code: 404, auth: 'EDGE_GRAPHQL', latencyMs: Date.now() - t0 };
        return;
      }
      const getCount = (diff: string) => stats.find((s) => s.difficulty === diff)?.count ?? 0;

      results.leetcode = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_GRAPHQL',
        timestamp: Date.now(),
        main: `${getCount('All')} Problems Solved`,
        sub: `Easy ${getCount('Easy')} · Med ${getCount('Medium')} · Hard ${getCount('Hard')}`,
        meta: getCount('All'),
        latencyMs: Date.now() - t0,
      };
    })(),

    // 8. GitLab (Zero-Key Public Events REST — username 'statueofdavid')
    (async () => {
      const t0 = Date.now();
      const res = await fetch('https://gitlab.com/api/v4/users/statueofdavid/events?per_page=5', {
        headers: { 'User-Agent': 'declared-space-uplink' },
      });
      if (!res.ok) {
        results.gitlab = { status: 'ERROR', code: res.status, auth: 'EDGE_PUBLIC', latencyMs: Date.now() - t0 };
        return;
      }
      const events: any[] = await res.json();
      const latest = events[0];
      results.gitlab = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_PUBLIC',
        timestamp: latest?.created_at ? new Date(latest.created_at).getTime() : Date.now(),
        main: latest?.push_data?.commit_title || latest?.action_name || 'GitLab Profile Active',
        sub: latest?.target_type ? `Target: ${latest.target_type}` : 'gitlab.com/statueofdavid',
        meta: events.length,
        latencyMs: Date.now() - t0,
      };
    })(),

    // 9. Duolingo (Zero-Key Public Profile Endpoint — username 'statueofdavid')
    (async () => {
      const t0 = Date.now();
      const res = await fetch('https://www.duolingo.com/2017-06-30/users?username=statueofdavid', {
        headers: { 'User-Agent': 'declared-space-uplink' },
      });
      if (!res.ok) {
        results.duolingo = { status: 'ERROR', code: res.status, auth: 'EDGE_PUBLIC', latencyMs: Date.now() - t0 };
        return;
      }
      const json: any = await res.json();
      const user = json?.users?.[0];
      if (!user) {
        results.duolingo = { status: 'ERROR', code: 404, auth: 'EDGE_PUBLIC', latencyMs: Date.now() - t0 };
        return;
      }
      results.duolingo = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_PUBLIC',
        timestamp: Date.now(),
        main: `${user.streak ?? 0}-Day Streak · ${Number(user.totalXp || 0).toLocaleString()} XP`,
        sub: `Active Course: ${(user.learningLanguage || 'EN').toUpperCase()}`,
        meta: user.streak ?? 0,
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
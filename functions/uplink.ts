interface Env {
  GITHUB_TOKEN?: string;
  MONKEY_TYPE_TOKEN?: string;
  STACKOVERFLOW_TOKEN?: string;
  STEAM_TOKEN?: string;
  X_BEARER_TOKEN?: string;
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

const edgeWarmCache: Record<string, { expiresAt: number; payload: any }> = {};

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
    // 1. GitHub (Secret: GITHUB_TOKEN — filters to genuine authoring events)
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
      const authoringTypes = new Set(['PushEvent', 'PullRequestEvent', 'CreateEvent', 'ReleaseEvent']);
      const latest =
        events.find((e) => authoringTypes.has(e.type) && e.repo) ||
        events.find((e) => e.repo) ||
        events[0];
      const rolling24h = Date.now() - 86400000;
      const velocity = events.filter((e) => new Date(e.created_at).getTime() > rolling24h).length;

      if (latest) {
        const [repoRes, userRes] = await Promise.all([
          fetch(`https://api.github.com/repos/${latest.repo.name}`, { headers: ghHeaders }),
          fetch('https://api.github.com/users/statueofdavid', { headers: ghHeaders }),
        ]);
        const repo: any = repoRes.ok ? await repoRes.json() : {};
        const user: any = userRes.ok ? await userRes.json() : {};
        const parsedTs = latest.created_at ? Date.parse(latest.created_at) : 0;
        const ts = Number.isNaN(parsedTs) ? 0 : parsedTs;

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
        const parsedTs = posts[0].published_at ? Date.parse(posts[0].published_at) : 0;
        const ts = Number.isNaN(parsedTs) ? 0 : parsedTs;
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
        xml.match(/<item>[\s\S]*?<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/i) ||
        xml.match(/<item>[\s\S]*?<title[^>]*>([\s\S]*?)<\/title>/i);
      const dateMatch = xml.match(/<item>[\s\S]*?<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
      const parsedTs = dateMatch ? Date.parse(dateMatch[1].trim()) : 0;
      const ts = Number.isNaN(parsedTs) ? 0 : parsedTs;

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

    // 4. Steam (Secret: STEAM_TOKEN — direct SteamID64 lookup)
    (async () => {
      const t0 = Date.now();
      if (!context.env.STEAM_TOKEN) {
        results.steam = {
          status: 'UNCONFIGURED',
          code: 0,
          auth: 'MISSING_SECRET',
          timestamp: 0,
          main: 'dlibd',
          sub: 'View Profile on Steam',
          latencyMs: 0,
        };
        return;
      }
      const key = encodeURIComponent(context.env.STEAM_TOKEN);
      const steamId = '76561198159035727';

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
        timestamp: activeGame ? Date.now() : 0,
        main: activeGame ? `In-Game: ${activeGame}` : `Steam ${personaState}`,
        sub: topRecent
          ? `${topRecent.name} (${Math.round((topRecent.playtime_2weeks || 0) / 60)}h / 2w)`
          : player?.personaname || 'dlibd',
        meta: recentGames.length,
        latencyMs: Date.now() - t0,
      };
    })(),

    // 5. Monkeytype (Secret: MONKEY_TYPE_TOKEN — ApeKey for 'sandyp')
    (async () => {
      const t0 = Date.now();
      if (!context.env.MONKEY_TYPE_TOKEN) {
        results.monkeytype = {
          status: 'UNCONFIGURED',
          code: 0,
          auth: 'MISSING_SECRET',
          timestamp: 0,
          main: '@sandyp',
          sub: 'View Profile on Monkeytype',
          latencyMs: 0,
        };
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
        timestamp: best?.timestamp || 0,
        main: best ? `${Math.round(best.wpm)} WPM · ${Math.round(best.acc)}% ACC (60s)` : '@sandyp Telemetry Active',
        sub: `@sandyp · Streak: ${streak}d · Consistency: ${best?.consistency ? `${Math.round(best.consistency)}%` : '—'}`,
        meta: best ? Math.round(best.wpm) : 0,
        latencyMs: Date.now() - t0,
      };
    })(),

    // 6. Stack Overflow (Secret: STACKOVERFLOW_TOKEN — user 6732430 with warm-cache fallback)
    (async () => {
      const t0 = Date.now();
      const cached = edgeWarmCache.stackoverflow;
      if (cached && cached.expiresAt > Date.now()) {
        results.stackoverflow = { ...cached.payload, latencyMs: Date.now() - t0 };
        return;
      }

      const params = new URLSearchParams({ site: 'stackoverflow', filter: 'default' });
      if (context.env.STACKOVERFLOW_TOKEN) {
        params.set('key', context.env.STACKOVERFLOW_TOKEN);
      }
      const res = await fetch(`https://api.stackexchange.com/2.3/users/6732430?${params.toString()}`, {
        headers: {
          'User-Agent': 'dvm-spatial-uplink/1.0 (+https://declared.space)',
          Accept: 'application/json',
        },
      });

      if (!res.ok) {
        if (cached) {
          results.stackoverflow = {
            ...cached.payload,
            sub: `${cached.payload.sub} (Cached · Upstream ${res.status})`,
            latencyMs: Date.now() - t0,
          };
          return;
        }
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
      const backoffMs = (json.backoff ? Number(json.backoff) + 5 : 900) * 1000;

      const payload = {
        status: 'ONLINE',
        code: 200,
        auth: context.env.STACKOVERFLOW_TOKEN ? 'EDGE_TOKEN' : 'EDGE_PUBLIC',
        timestamp: 0,
        main: `${Number(user.reputation || 0).toLocaleString()} Reputation`,
        sub: `Badges: ${badges.gold}G · ${badges.silver}S · ${badges.bronze}B`,
        meta: user.reputation || 0,
      };

      edgeWarmCache.stackoverflow = {
        expiresAt: Date.now() + Math.max(backoffMs, 15 * 60 * 1000),
        payload,
      };

      results.stackoverflow = {
        ...payload,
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
        timestamp: 0,
        main: `${getCount('All')} Problems Solved`,
        sub: `Easy ${getCount('Easy')} · Med ${getCount('Medium')} · Hard ${getCount('Hard')}`,
        meta: getCount('All'),
        latencyMs: Date.now() - t0,
      };
    })(),

    // 8. GitLab (Zero-Key Public Events REST — filters to actual code pushes/merges)
    (async () => {
      const t0 = Date.now();
      const res = await fetch('https://gitlab.com/api/v4/users/statueofdavid/events?per_page=10', {
        headers: { 'User-Agent': 'declared-space-uplink' },
      });
      if (!res.ok) {
        results.gitlab = { status: 'ERROR', code: res.status, auth: 'EDGE_PUBLIC', latencyMs: Date.now() - t0 };
        return;
      }
      const events: any[] = await res.json();
      const codeEvent = events.find(
        (e) => e.push_data || e.action_name === 'pushed to' || e.action_name === 'accepted'
      );
      const parsedTs = codeEvent?.created_at ? Date.parse(codeEvent.created_at) : 0;

      results.gitlab = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_PUBLIC',
        timestamp: Number.isNaN(parsedTs) ? 0 : parsedTs,
        main: codeEvent?.push_data?.commit_title || 'GitLab Profile Active',
        sub: codeEvent?.target_type ? `Target: ${codeEvent.target_type}` : 'gitlab.com/statueofdavid',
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
      const streak = user.streak ?? 0;
      const parsedTs =
        streak > 0 && user.streakData?.currentStreak?.endDate
          ? Date.parse(user.streakData.currentStreak.endDate)
          : 0;

      results.duolingo = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_PUBLIC',
        timestamp: Number.isNaN(parsedTs) ? 0 : parsedTs,
        main: `${streak}-Day Streak · ${Number(user.totalXp || 0).toLocaleString()} XP`,
        sub: `Active Course: ${(user.learningLanguage || 'EN').toUpperCase()}`,
        meta: streak,
        latencyMs: Date.now() - t0,
      };
    })(),

    // 10. Bluesky (@sodvm.bsky.social — Zero-Key AT Protocol)
    (async () => {
      const t0 = Date.now();
      const actor = 'sodvm.bsky.social';
      const res = await fetch(
        `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(actor)}&limit=5&filter=posts_no_replies`,
        { headers: { 'User-Agent': 'declared-space-uplink' } }
      );
      if (!res.ok) {
        results.bluesky = { status: 'ERROR', code: res.status, auth: 'EDGE_ATPROTO', latencyMs: Date.now() - t0 };
        return;
      }
      const json: any = await res.json();
      const post = json?.feed?.[0]?.post;
      const record = post?.record;
      const parsedTs = record?.createdAt ? Date.parse(record.createdAt) : 0;

      results.bluesky = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_ATPROTO',
        timestamp: Number.isNaN(parsedTs) ? 0 : parsedTs,
        main: record?.text ? record.text.slice(0, 120) : `@${actor} Online`,
        sub: post ? `${post.likeCount ?? 0} Likes · ${post.repostCount ?? 0} Reposts` : `@${actor}`,
        meta: post?.likeCount ?? 0,
        latencyMs: Date.now() - t0,
      };
    })(),

    // 11. Mastodon (@statueofdavid@mastodon.social — Zero-Key ActivityPub)
    (async () => {
      const t0 = Date.now();
      const instance = 'https://mastodon.social';
      const acct = 'statueofdavid';
      const lookupRes = await fetch(
        `${instance}/api/v1/accounts/lookup?acct=${encodeURIComponent(acct)}`,
        { headers: { 'User-Agent': 'declared-space-uplink' } }
      );
      if (!lookupRes.ok) {
        results.mastodon = { status: 'ERROR', code: lookupRes.status, auth: 'EDGE_ACTIVITYPUB', latencyMs: Date.now() - t0 };
        return;
      }
      const account: any = await lookupRes.json();
      const statusesRes = await fetch(
        `${instance}/api/v1/accounts/${account.id}/statuses?limit=1&exclude_replies=true&exclude_reblogs=true`,
        { headers: { 'User-Agent': 'declared-space-uplink' } }
      );
      const statuses: any[] = statusesRes.ok ? await statusesRes.json() : [];
      const latest = statuses[0];
      const plainText = latest?.content ? latest.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
      const parsedTs = latest?.created_at ? Date.parse(latest.created_at) : 0;

      results.mastodon = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_ACTIVITYPUB',
        timestamp: Number.isNaN(parsedTs) ? 0 : parsedTs,
        main: plainText ? plainText.slice(0, 120) : `@${acct}@mastodon.social`,
        sub: `${account.followers_count ?? 0} Followers · ${account.statuses_count ?? 0} Posts`,
        meta: account.statuses_count ?? 0,
        latencyMs: Date.now() - t0,
      };
    })(),

    // 12. Hacker News (sodvm — Zero-Key Firebase JSON)
    (async () => {
      const t0 = Date.now();
      const hnUser = 'sodvm';
      const userRes = await fetch(`https://hacker-news.firebaseio.com/v0/user/${hnUser}.json`);
      if (!userRes.ok) {
        results.hackernews = { status: 'ERROR', code: userRes.status, auth: 'EDGE_FIREBASE', latencyMs: Date.now() - t0 };
        return;
      }
      const user: any = await userRes.json();
      if (!user) {
        results.hackernews = { status: 'ERROR', code: 404, auth: 'EDGE_FIREBASE', latencyMs: Date.now() - t0 };
        return;
      }
      const latestId = user.submitted?.[0];
      let latestItem: any = null;
      if (latestId) {
        const itemRes = await fetch(`https://hacker-news.firebaseio.com/v0/item/${latestId}.json`);
        if (itemRes.ok) latestItem = await itemRes.json();
      }
      const ts = latestItem?.time ? latestItem.time * 1000 : 0;

      results.hackernews = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_FIREBASE',
        timestamp: ts,
        main: latestItem?.title || (latestItem?.text ? latestItem.text.replace(/<[^>]+>/g, ' ').slice(0, 100) : `${user.karma ?? 0} Karma`),
        sub: `${Number(user.karma ?? 0).toLocaleString()} Karma · ${user.submitted?.length ?? 0} Submissions`,
        meta: user.karma ?? 0,
        latencyMs: Date.now() - t0,
      };
    })(),

    // 13. YouTube (@statueofdvm — Resolves UC channel_id once, then reads Atom RSS)
    (async () => {
      const t0 = Date.now();
      let channelId = edgeWarmCache.youtubeChannelId?.payload as string | undefined;

      if (!channelId) {
        const handleRes = await fetch('https://www.youtube.com/@statueofdvm', {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; declared-space-uplink/1.0)' },
        });
        if (handleRes.ok) {
          const html = await handleRes.text();
          const match =
            html.match(/channel_id=(UC[a-zA-Z0-9_-]{22})/) ||
            html.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/);
          if (match?.[1]) {
            channelId = match[1];
            edgeWarmCache.youtubeChannelId = {
              expiresAt: Date.now() + 24 * 60 * 60 * 1000,
              payload: channelId,
            };
          }
        }
      }

      if (!channelId) {
        results.youtube = { status: 'ERROR', code: 404, auth: 'EDGE_RSS', timestamp: 0, main: 'Channel ID unresolved', latencyMs: Date.now() - t0 };
        return;
      }

      const feedRes = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`, {
        headers: { 'User-Agent': 'declared-space-uplink' },
      });
      if (!feedRes.ok) {
        results.youtube = { status: 'ERROR', code: feedRes.status, auth: 'EDGE_RSS', timestamp: 0, latencyMs: Date.now() - t0 };
        return;
      }

      const xml = await feedRes.text();
      const titleMatch = xml.match(/<entry>[\s\S]*?<title>([\s\S]*?)<\/title>/i);
      const publishedMatch = xml.match(/<entry>[\s\S]*?<published>([\s\S]*?)<\/published>/i);
      const parsedTs = publishedMatch ? Date.parse(publishedMatch[1].trim()) : 0;

      results.youtube = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_RSS',
        timestamp: Number.isNaN(parsedTs) ? 0 : parsedTs,
        main: titleMatch ? titleMatch[1].trim() : 'YouTube Channel Active',
        sub: 'youtube.com/@statueofdvm',
        latencyMs: Date.now() - t0,
      };
    })(),

    // 14. X / Twitter (Secret: X_BEARER_TOKEN — graceful UNCONFIGURED fallback until token is bound)
    (async () => {
      const t0 = Date.now();
      if (!context.env.X_BEARER_TOKEN) {
        results.twitter = {
          status: 'UNCONFIGURED',
          code: 0,
          auth: 'MISSING_SECRET',
          timestamp: 0,
          main: '@StatueOfDavid',
          sub: 'View Profile on X',
          latencyMs: 0,
        };
        return;
      }
      const cached = edgeWarmCache.twitter;
      if (cached && cached.expiresAt > Date.now()) {
        results.twitter = { ...cached.payload, latencyMs: Date.now() - t0 };
        return;
      }
      const xHeaders = { Authorization: `Bearer ${context.env.X_BEARER_TOKEN}` };
      const userRes = await fetch('https://api.x.com/2/users/by/username/StatueOfDavid?user.fields=public_metrics', {
        headers: xHeaders,
      });
      if (!userRes.ok) {
        results.twitter = { status: 'ERROR', code: userRes.status, auth: 'EDGE_TOKEN', timestamp: 0, latencyMs: Date.now() - t0 };
        return;
      }
      const userJson: any = await userRes.json();
      const userId = userJson?.data?.id;
      const tweetsRes = await fetch(
        `https://api.x.com/2/users/${userId}/tweets?max_results=5&exclude=retweets,replies&tweet.fields=created_at,public_metrics`,
        { headers: xHeaders }
      );
      const tweetsJson: any = tweetsRes.ok ? await tweetsRes.json() : {};
      const latest = tweetsJson?.data?.[0];
      const ts = latest?.created_at ? Date.parse(latest.created_at) : 0;

      const payload = {
        status: 'ONLINE',
        code: 200,
        auth: 'EDGE_TOKEN',
        timestamp: Number.isNaN(ts) ? 0 : ts,
        main: latest?.text ? latest.text.slice(0, 120) : '@StatueOfDavid Active',
        sub: `${userJson?.data?.public_metrics?.followers_count ?? 0} Followers`,
        meta: latest?.public_metrics?.like_count ?? 0,
      };
      edgeWarmCache.twitter = { expiresAt: Date.now() + 15 * 60 * 1000, payload };
      results.twitter = { ...payload, latencyMs: Date.now() - t0 };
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
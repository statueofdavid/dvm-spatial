import { Env, NodeTelemetry } from '../utils/types';

const STEAM_PERSONA_STATES: Record<number, string> = {
  0: 'OFFLINE',
  1: 'ONLINE',
  2: 'BUSY',
  3: 'AWAY',
  4: 'SNOOZE',
  5: 'LOOKING TO TRADE',
  6: 'LOOKING TO PLAY',
};

export async function fetchSteam(env: Env): Promise<NodeTelemetry> {
  const t0 = Date.now();
  if (!env.STEAM_TOKEN) {
    return {
      status: 'UNCONFIGURED',
      code: 0,
      auth: 'MISSING_SECRET',
      timestamp: 0,
      main: 'dlibd',
      sub: 'View Profile on Steam',
      latencyMs: 0,
    };
  }

  const key = encodeURIComponent(env.STEAM_TOKEN);
  const steamId = '76561198159035727';

  const [summaryRes, recentRes] = await Promise.all([
    fetch(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${key}&steamids=${steamId}`),
    fetch(`https://api.steampowered.com/IPlayerService/GetRecentlyPlayedGames/v1/?key=${key}&steamid=${steamId}&count=3`),
  ]);

  if (!summaryRes.ok) {
    return { status: 'ERROR', code: summaryRes.status, auth: 'EDGE_TOKEN', timestamp: 0, latencyMs: Date.now() - t0 };
  }

  const summaryJson: any = await summaryRes.json();
  const recentJson: any = recentRes.ok ? await recentRes.json() : {};
  const player = summaryJson?.response?.players?.[0];
  const recentGames: any[] = recentJson?.response?.games || [];
  const personaState = player ? STEAM_PERSONA_STATES[player.personastate] || 'ONLINE' : 'ONLINE';
  const activeGame = player?.gameextrainfo;
  const topRecent = recentGames[0];

  return {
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
}
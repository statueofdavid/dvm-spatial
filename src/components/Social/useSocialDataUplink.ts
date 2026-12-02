import { useState, useEffect } from 'react';
import { logger } from '../../utils/logger';

export interface TelemetryNode {
  status: 'ONLINE' | 'OFFLINE' | 'ERROR' | 'LOCKED';
  code: number;
  auth: string;
  timestamp?: number;
  relativeTime?: string;
  main?: string;
  sub?: string;
  language?: string;
  stars?: number;
  velocity?: number;
  repos?: number;
  meta?: number;
  latencyMs?: number;
}

export type TelemetryState = {
  isLoading: boolean;
  uplinkTier?: 'LOCAL_CACHE' | 'EDGE_PROXY' | 'DIRECT_FALLBACK' | 'STANDBY';
} & Record<string, TelemetryNode | boolean | string | undefined>;

const CACHE_KEY = 'dvm_social_uplink_v3';

function formatRelativeTime(ts?: number): string {
  if (!ts) return 'LIVE';
  const diffMins = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMins < 60) return `${diffMins}M AGO`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}H AGO`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}D AGO`;
}

function hydrateRelativeTimes(nodes: Record<string, TelemetryNode>): Record<string, TelemetryNode> {
  const hydrated: Record<string, TelemetryNode> = {};
  for (const [key, node] of Object.entries(nodes)) {
    hydrated[key] = node.timestamp
      ? { ...node, relativeTime: formatRelativeTime(node.timestamp) }
      : node;
  }
  return hydrated;
}

export function useSocialDataUplink(): TelemetryState {
  const [telemetry, setTelemetry] = useState<TelemetryState>(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        logger.debug('[Uplink] Hydrated instant snapshot from localStorage', {
          cachedAt: parsed.cachedAt,
        });
        return {
          ...hydrateRelativeTimes(parsed.nodes),
          isLoading: false,
          uplinkTier: 'LOCAL_CACHE',
        };
      }
    } catch (err) {
      logger.warn('[Uplink] Failed to read localStorage cache', err);
    }
    return { isLoading: true, uplinkTier: 'STANDBY' };
  });

  useEffect(() => {
    let cancelled = false;

    const createStandbyNode = (
      authType: string,
      mainText: string,
      subText: string,
      code = 200
    ): TelemetryNode => ({
      status: 'LOCKED',
      code,
      auth: authType,
      timestamp: 0,
      main: mainText,
      sub: subText,
    });

    const buildStandbyNodes = (): Record<string, TelemetryNode> => ({
      // --- TECH ---
      gitlab: createStandbyNode('MIRRORS', '@statueofdavid', 'Source mirrors & CI pipelines'),
      digitalocean: createStandbyNode('INFRA', 'Cloud & Droplets', 'Hosting & edge infrastructure'),
      stackoverflow: createStandbyNode('Q&A_ARCHIVE', 'users/6732430/dvm', 'Developer answers & debugging'),
      namecheap: createStandbyNode('DNS_ROOT', 'declared.space', 'Domain registry & routing'),
      leetcode: createStandbyNode('KATAS', '@statueofdavid', 'Algorithm & data structure drills'),

      // --- SOCIAL ---
      linkedin: createStandbyNode('NETWORK', 'in/dmill', 'Career timeline & direct messages'),
      twitter: createStandbyNode('DISPATCH', '@StatueOfDavid', 'Short-form thoughts & build logs'),
      reddit: createStandbyNode('THREADS', 'u/declaredspace', 'Maker, Linux & spatial communities'),
      medium: createStandbyNode('ESSAYS', '@declaredspace', 'Long-form technical writing'),
      meetup: createStandbyNode('IN_PERSON', 'Local Builder Sync', 'Community meetups & workshops'),

      // --- GAMES ---
      steam: createStandbyNode('PC_RIG', 'id/statueofdavid', 'Game library & co-op sessions'),
      epic: createStandbyNode('UNREAL', 'Epic Storefront', 'PC titles & 3D engine tools'),
      zwift: createStandbyNode('ENDURANCE', 'Watopia Rides', 'Indoor cycling & elevation logs'),

      // --- LEARNING ---
      duolingo: createStandbyNode('STREAK', '@statueofdavid', 'Daily language drills & XP'),
      monkeytype: createStandbyNode('WPM_LAB', 'Keystroke Velocity', 'Mechanical keyboard speed tests'),

      // --- DONATE ---
      venmo: createStandbyNode('TIP_JAR', '@dlibd', 'Fuel coffee & solder for the next build'),
    });

    async function fetchDirectFallback(): Promise<Record<string, TelemetryNode>> {
      const results: Record<string, TelemetryNode> = {};

      // 1. GitHub direct
      try {
        const t0 = performance.now();
        const ghRes = await fetch('https://api.github.com/users/statueofdavid/events/public');
        if (ghRes.ok) {
          const events = await ghRes.json();
          const latest = events.find((e: { repo?: unknown }) => e.repo) || events[0];
          const rolling24h = Date.now() - 86400000;
          const vel = events.filter((e: { created_at: string }) => new Date(e.created_at).getTime() > rolling24h).length;
          if (latest) {
            const ts = latest.created_at ? new Date(latest.created_at).getTime() : Date.now();
            const [repoRes, userRes] = await Promise.all([
              fetch(`https://api.github.com/repos/${latest.repo.name}`),
              fetch('https://api.github.com/users/statueofdavid'),
            ]);
            const [repo, user] = await Promise.all([repoRes.json(), userRes.json()]);
            results.github = {
              status: 'ONLINE',
              code: 200,
              auth: 'DIRECT_PUBLIC',
              timestamp: ts,
              main: latest.payload?.commits?.[0]?.message || latest.type.replace('Event', ''),
              sub: latest.repo.name.split('/')[1] || latest.repo.name,
              language: repo.language?.toUpperCase() || 'TYPESCRIPT',
              stars: repo.stargazers_count || 0,
              velocity: vel,
              repos: user.public_repos || 0,
              latencyMs: Math.round(performance.now() - t0),
            };
          }
        } else {
          logger.warn('[Uplink:Direct] GitHub returned non-OK', { status: ghRes.status });
        }
      } catch (err) {
        logger.error('[Uplink:Direct] GitHub fetch failed', err);
      }

      // 2. Dev.to direct
      try {
        const t0 = performance.now();
        const dtRes = await fetch('https://dev.to/api/articles?username=statueofdavid');
        if (dtRes.ok) {
          const posts = await dtRes.json();
          if (posts.length > 0) {
            const ts = posts[0].published_at ? new Date(posts[0].published_at).getTime() : Date.now();
            results.devto = {
              status: 'ONLINE',
              code: 200,
              auth: 'DIRECT_PUBLIC',
              timestamp: ts,
              main: posts[0].title,
              sub: posts[0].tag_list?.map((t: string) => `#${t}`).join(' ') || 'Technical Essay',
              meta: posts[0].public_reactions_count,
              latencyMs: Math.round(performance.now() - t0),
            };
          }
        }
      } catch (err) {
        logger.error('[Uplink:Direct] Dev.to fetch failed', err);
      }

      // 3. Substack (@sodvm) direct via CORS fallback
      const substackUrl = 'https://sodvm.substack.com/feed';
      try {
        const t0 = performance.now();
        const ssRes = await fetch(
          `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(substackUrl)}`
        );
        if (ssRes.ok) {
          const feed = await ssRes.json();
          const item = feed.items?.[0];
          const ts = item?.pubDate ? new Date(item.pubDate).getTime() : Date.now();
          results.substack = {
            status: 'ONLINE',
            code: 200,
            auth: 'DIRECT_RSS',
            timestamp: ts,
            main: item?.title || 'Latest Dispatch on @sodvm',
            sub: 'substack.com/@sodvm',
            latencyMs: Math.round(performance.now() - t0),
          };
        }
      } catch (err) {
        logger.warn('[Uplink:Direct] Substack RSS fallback failed', err);
      }

      return results;
    }

    async function syncUplink(): Promise<void> {
      const cycleStart = performance.now();
      let liveNodes: Record<string, TelemetryNode> = {};
      let resolvedTier: 'EDGE_PROXY' | 'DIRECT_FALLBACK' = 'EDGE_PROXY';

      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 3500);

        const edgeRes = await fetch('/api/uplink', { signal: controller.signal });
        window.clearTimeout(timer);

        if (!edgeRes.ok) {
          throw new Error(`Edge proxy HTTP ${edgeRes.status}`);
        }

        const payload = await edgeRes.json();
        liveNodes = payload.nodes || {};

        const onlineCount = Object.values(liveNodes).filter((n) => n?.status === 'ONLINE').length;
        if (onlineCount === 0) {
          throw new Error('Edge proxy returned 0 online nodes');
        }

        logger.debug('[Uplink] Tier 1 EDGE_PROXY succeeded', {
          durationMs: Math.round(performance.now() - cycleStart),
          onlineNodes: Object.keys(liveNodes),
        });
      } catch (edgeErr) {
        resolvedTier = 'DIRECT_FALLBACK';
        logger.warn('[Uplink] Tier 1 EDGE_PROXY degraded — engaging Tier 2 DIRECT_FALLBACK', {
          reason: edgeErr instanceof Error ? edgeErr.message : String(edgeErr),
        });
        liveNodes = await fetchDirectFallback();
        logger.debug('[Uplink] Tier 2 DIRECT_FALLBACK completed', {
          durationMs: Math.round(performance.now() - cycleStart),
          onlineNodes: Object.keys(liveNodes),
        });
      }

      if (cancelled) return;

      const mergedNodes = hydrateRelativeTimes({
        ...buildStandbyNodes(),
        ...liveNodes,
      });

      setTelemetry({
        ...mergedNodes,
        isLoading: false,
        uplinkTier: resolvedTier,
      });

      try {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ cachedAt: Date.now(), nodes: mergedNodes })
        );
      } catch {
        // Ignore storage quota errors
      }
    }

    void syncUplink();
    const heartbeat = setInterval(syncUplink, 300000);
    return () => {
      cancelled = true;
      clearInterval(heartbeat);
    };
  }, []);

  return telemetry;
}
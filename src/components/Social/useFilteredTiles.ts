import { useMemo } from 'react';
import { SocialTiles } from '../../data/SocialTiles';
import { TelemetryState } from './useSocialDataUplink';

export function useFilteredTiles(activeFilter: string, telemetry: TelemetryState) {
  return useMemo(() => {
    const indexMap = new Map(SocialTiles.map((tile, idx) => [tile.id, idx]));

    return [...SocialTiles]
      .filter((t) => activeFilter === 'ALL' || t.category.toUpperCase() === activeFilter)
      .sort((a, b) => {
        const nodeA = typeof telemetry[a.id] === 'object' ? (telemetry[a.id] as any) : null;
        const nodeB = typeof telemetry[b.id] === 'object' ? (telemetry[b.id] as any) : null;

        const isOnlineA = nodeA?.status === 'ONLINE';
        const isOnlineB = nodeB?.status === 'ONLINE';
        const timeA = isOnlineA && typeof nodeA?.timestamp === 'number' ? nodeA.timestamp : 0;
        const timeB = isOnlineB && typeof nodeB?.timestamp === 'number' ? nodeB.timestamp : 0;

        const tierA = isOnlineA ? (timeA > 0 ? 0 : 1) : 2;
        const tierB = isOnlineB ? (timeB > 0 ? 0 : 1) : 2;

        if (tierA !== tierB) return tierA - tierB;
        if (tierA === 0 && timeB !== timeA) return timeB - timeA;

        // Preserve curated SocialTiles order within baseline & unconfigured tiers
        return (indexMap.get(a.id) ?? 0) - (indexMap.get(b.id) ?? 0);
      });
  }, [activeFilter, telemetry]);
}
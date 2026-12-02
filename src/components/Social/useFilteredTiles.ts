import { useMemo } from 'react';
import { SocialTiles } from '../../data/SocialTiles';
import { TelemetryState } from './useSocialDataUplink';

export function useFilteredTiles(activeFilter: string, telemetry: TelemetryState) {
  return useMemo(() => {
    return [...SocialTiles]
      .filter((t) => activeFilter === 'ALL' || t.category.toUpperCase() === activeFilter)
      .sort((a, b) => {
        const nodeA = typeof telemetry[a.id] === 'object' ? (telemetry[a.id] as any) : null;
        const nodeB = typeof telemetry[b.id] === 'object' ? (telemetry[b.id] as any) : null;

        const onlineA = nodeA?.status === 'ONLINE' ? 0 : 1;
        const onlineB = nodeB?.status === 'ONLINE' ? 0 : 1;

        if (onlineA !== onlineB) return onlineA - onlineB;

        // Bubble most recent activity to slot #1
        const timeA = nodeA?.timestamp || 0;
        const timeB = nodeB?.timestamp || 0;
        return timeB - timeA;
      });
  }, [activeFilter, telemetry]);
}
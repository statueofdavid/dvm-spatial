export const edgeWarmCache: Record<string, { expiresAt: number; payload: any }> = {};

export function safeTimestamp(raw?: string | null): number {
  if (!raw) return 0;
  const parsed = Date.parse(raw.trim());
  return Number.isNaN(parsed) ? 0 : parsed;
}
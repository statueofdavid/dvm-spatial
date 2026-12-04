import React, { useState, useEffect, useCallback } from 'react';
import { PGlite } from '@electric-sql/pglite';
import type { AtsRole } from '../../../functions/atsReader';

interface NodeHealth {
  status: 'ONLINE' | 'UNCONFIGURED' | 'ERROR' | 'OFFLINE' | 'LOCKED';
  code: number;
  auth: string;
  latencyMs?: number;
  main?: string;
  sub?: string;
  timestamp?: number;
}

interface HealthSnapshot {
  checkedAt: number;
  edgeDurationMs: number;
  secretsBound: Record<string, boolean>;
  nodes: Record<string, NodeHealth>;
}

interface AtsSnapshot {
  checkedAt: number;
  durationMs: number;
  boards: Record<string, { ok: boolean; total: number }>;
  roles: AtsRole[];
}

interface ProbeHistoryEntry {
  timestamp: number;
  ok: boolean;
  latencyMs: number;
}

type AdminTab = 'health' | 'ats' | 'database';
const UPLINK_CACHE_KEY = 'dvm_social_uplink_v3';

export default function SocialApiHealthConsole(): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<AdminTab>('health');
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [history, setHistory] = useState<Record<string, ProbeHistoryEntry[]>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [localCacheInfo, setLocalCacheInfo] = useState<{ exists: boolean; cachedAt?: string; nodeCount?: number }>({
    exists: false,
  });

  // ATS Radar state
  const [atsData, setAtsData] = useState<AtsSnapshot | null>(null);
  const [atsQuery, setAtsQuery] = useState<string>('');
  const [atsLoading, setAtsLoading] = useState<boolean>(false);

  // PGlite console state
  const [sqlQuery, setSqlQuery] = useState<string>(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';"
  );
  const [sqlResult, setSqlResult] = useState<string>('Ready. Click "RUN SQL" to query local PGlite.');
  const [sqlRunning, setSqlRunning] = useState<boolean>(false);

  const inspectLocalCache = useCallback(() => {
    try {
      const raw = localStorage.getItem(UPLINK_CACHE_KEY);
      if (!raw) {
        setLocalCacheInfo({ exists: false });
        return;
      }
      const parsed = JSON.parse(raw);
      setLocalCacheInfo({
        exists: true,
        cachedAt: parsed.cachedAt ? new Date(parsed.cachedAt).toLocaleTimeString() : 'Unknown',
        nodeCount: parsed.nodes ? Object.keys(parsed.nodes).length : 0,
      });
    } catch {
      setLocalCacheInfo({ exists: false });
    }
  }, []);

  const runHealthProbe = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/health', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      const data: HealthSnapshot = await res.json();
      setHealth(data);

      setHistory((prev) => {
        const next = { ...prev };
        for (const [service, node] of Object.entries(data.nodes)) {
          const entry: ProbeHistoryEntry = {
            timestamp: data.checkedAt,
            ok: node.status === 'ONLINE',
            latencyMs: node.latencyMs ?? data.edgeDurationMs,
          };
          next[service] = [...(prev[service] || []).slice(-19), entry];
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reach /api/admin/health');
    } finally {
      setLoading(false);
      inspectLocalCache();
    }
  }, [inspectLocalCache]);

  const runAtsScan = useCallback(async (query = '') => {
    setAtsLoading(true);
    try {
      const qs = query ? `?q=${encodeURIComponent(query)}` : '';
      const res = await fetch(`/api/admin/ats-radar${qs}`, { cache: 'no-store' });
      if (res.ok) {
        const data: AtsSnapshot = await res.json();
        setAtsData(data);
      }
    } finally {
      setAtsLoading(false);
    }
  }, []);

  useEffect(() => {
    void runHealthProbe();
  }, [runHealthProbe]);

  useEffect(() => {
    if (activeTab === 'ats' && !atsData && !atsLoading) {
      void runAtsScan();
    }
  }, [activeTab, atsData, atsLoading, runAtsScan]);

  const handlePurgeCache = () => {
    localStorage.removeItem(UPLINK_CACHE_KEY);
    inspectLocalCache();
  };

  const handleRunSql = async () => {
    setSqlRunning(true);
    try {
      const db = new PGlite('idb://dvm-spatial');
      const res = await db.query(sqlQuery);
      setSqlResult(JSON.stringify(res.rows, null, 2));
    } catch (err) {
      setSqlResult(`SQL Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSqlRunning(false);
    }
  };

  const computeUptime = (service: string): string => {
    const entries = history[service] || [];
    if (entries.length === 0) return '—';
    const okCount = entries.filter((e) => e.ok).length;
    return `${Math.round((okCount / entries.length) * 100)}% (${okCount}/${entries.length})`;
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        overflowY: 'auto',
        overflowX: 'hidden',
        WebkitOverflowScrolling: 'touch',
        overscrollBehaviorY: 'contain',
        background: '#07090e',
        color: '#e2e8f0',
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif',
        padding: '32px 24px 96px',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ maxWidth: 1120, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Header & Tab Switcher */}
        <header
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            borderBottom: '1px solid rgba(255,255,255,0.12)',
            paddingBottom: 16,
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: -0.4 }}>
              Zero-Trust Command Center
            </h1>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              {(
                [
                  ['health', 'API Health'],
                  ['ats', 'ATS Radar'],
                  ['database', 'Local PGlite'],
                ] as Array<[AdminTab, string]>
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 999,
                    border: activeTab === tab ? '1px solid #f8fafc' : '1px solid rgba(255,255,255,0.14)',
                    background: activeTab === tab ? '#f8fafc' : 'rgba(255,255,255,0.04)',
                    color: activeTab === tab ? '#07090e' : '#cbd5e1',
                    fontWeight: 600,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <a
              href="/"
              style={{
                padding: '8px 14px',
                borderRadius: 999,
                border: '1px solid rgba(255,255,255,0.18)',
                color: '#cbd5e1',
                textDecoration: 'none',
                fontSize: 12,
                fontWeight: 500,
              }}
            >
              ← Spatial Hub
            </a>
            {activeTab === 'health' && (
              <button
                type="button"
                onClick={() => void runHealthProbe()}
                disabled={loading}
                style={{
                  padding: '8px 16px',
                  borderRadius: 999,
                  border: '1px solid #ff810a',
                  background: 'rgba(255, 129, 10, 0.15)',
                  color: '#ff810a',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 12,
                }}
              >
                {loading ? 'Probing...' : 'Run Live Probe'}
              </button>
            )}
          </div>
        </header>

        {error && (
          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: 'rgba(239, 68, 68, 0.14)',
              border: '1px solid #ef4444',
              color: '#fca5a5',
              fontSize: 13,
            }}
          >
            Probe Warning: {error}
          </div>
        )}

        {/* TAB 1: API HEALTH */}
        {activeTab === 'health' && (
          <>
            <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
              <div style={cardStyle}>
                <div style={labelStyle}>Edge Aggregation Latency</div>
                <div style={valueStyle}>{health ? `${health.edgeDurationMs} ms` : '—'}</div>
                <div style={subStyle}>
                  Last probe: {health ? new Date(health.checkedAt).toLocaleTimeString() : 'Pending'}
                </div>
              </div>

              <div style={cardStyle}>
                <div style={labelStyle}>Cloudflare Secrets Bound</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                  {health ? (
                    Object.entries(health.secretsBound).map(([key, bound]) => (
                      <div
                        key={key}
                        style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontFamily: 'monospace' }}
                      >
                        <span>{key}</span>
                        <span style={{ color: bound ? '#10b981' : '#f59e0b', fontWeight: 700 }}>
                          {bound ? 'BOUND' : 'MISSING'}
                        </span>
                      </div>
                    ))
                  ) : (
                    <span style={subStyle}>Checking worker env...</span>
                  )}
                </div>
              </div>

              <div style={cardStyle}>
                <div style={labelStyle}>Browser Uplink Cache</div>
                <div style={valueStyle}>{localCacheInfo.exists ? 'WARM' : 'EMPTY'}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
                  <span style={subStyle}>
                    {localCacheInfo.exists ? `${localCacheInfo.nodeCount} nodes @ ${localCacheInfo.cachedAt}` : 'No snapshot'}
                  </span>
                  {localCacheInfo.exists && (
                    <button type="button" onClick={handlePurgeCache} style={miniBtnStyle}>
                      Purge
                    </button>
                  )}
                </div>
              </div>
            </section>

            <section style={cardStyle}>
              <div style={{ ...labelStyle, marginBottom: 14 }}>Upstream Social API Health &amp; Session Uptime</div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.12)', color: '#94a3b8' }}>
                      <th style={thStyle}>Service</th>
                      <th style={thStyle}>Status</th>
                      <th style={thStyle}>HTTP</th>
                      <th style={thStyle}>Authentication Mode</th>
                      <th style={thStyle}>Latency</th>
                      <th style={thStyle}>Session Uptime</th>
                      <th style={thStyle}>Latest Payload</th>
                    </tr>
                  </thead>
                  <tbody>
                    {health &&
                      Object.entries(health.nodes).map(([service, node]) => {
                        const isOk = node.status === 'ONLINE';
                        return (
                          <tr key={service} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                            <td style={{ ...tdStyle, fontWeight: 700, textTransform: 'uppercase' }}>{service}</td>
                            <td style={tdStyle}>
                              <span
                                style={{
                                  padding: '2px 8px',
                                  borderRadius: 999,
                                  fontSize: 10,
                                  fontWeight: 700,
                                  background: isOk ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)',
                                  color: isOk ? '#10b981' : '#f87171',
                                }}
                              >
                                {node.status}
                              </span>
                            </td>
                            <td style={tdStyle}>{node.code}</td>
                            <td style={tdStyle}>{node.auth}</td>
                            <td style={tdStyle}>{node.latencyMs !== undefined ? `${node.latencyMs} ms` : '—'}</td>
                            <td style={tdStyle}>{computeUptime(service)}</td>
                            <td
                              style={{
                                ...tdStyle,
                                maxWidth: 280,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {node.main || node.sub || '—'}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {/* TAB 2: ZERO-TRUST ATS RADAR */}
        {activeTab === 'ats' && (
          <section style={cardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <div>
                <div style={labelStyle}>Public ATS Job-Board Watcher (Greenhouse · Lever · Ashby)</div>
                <div style={subStyle}>
                  {atsData
                    ? `${atsData.roles.length} matching roles found in ${atsData.durationMs}ms`
                    : 'Scan target engineering boards'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  value={atsQuery}
                  onChange={(e) => setAtsQuery(e.target.value)}
                  placeholder="Filter keyword (e.g. spatial)"
                  style={{
                    background: '#0d111a',
                    color: '#f8fafc',
                    border: '1px solid rgba(255,255,255,0.16)',
                    borderRadius: 999,
                    padding: '6px 14px',
                    fontSize: 12,
                  }}
                />
                <button
                  type="button"
                  onClick={() => void runAtsScan(atsQuery)}
                  disabled={atsLoading}
                  style={miniBtnStyle}
                >
                  {atsLoading ? 'Scanning...' : 'Scan Boards'}
                </button>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.12)', color: '#94a3b8' }}>
                    <th style={thStyle}>Company</th>
                    <th style={thStyle}>Role</th>
                    <th style={thStyle}>Location</th>
                    <th style={thStyle}>ATS</th>
                    <th style={thStyle}>Link</th>
                  </tr>
                </thead>
                <tbody>
                  {atsData?.roles.map((role) => (
                    <tr key={role.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{role.company}</td>
                      <td style={tdStyle}>{role.title}</td>
                      <td style={{ ...tdStyle, color: '#94a3b8' }}>{role.location}</td>
                      <td style={tdStyle}>{role.provider}</td>
                      <td style={tdStyle}>
                        <a
                          href={role.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: '#60a5fa', textDecoration: 'none' }}
                        >
                          Apply ↗
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: LOCAL PGLITE */}
        {activeTab === 'database' && (
          <section style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={labelStyle}>Embedded PGlite (idb://dvm-spatial) Diagnostic Query</span>
              <button type="button" onClick={() => void handleRunSql()} disabled={sqlRunning} style={miniBtnStyle}>
                {sqlRunning ? 'EXECUTING...' : 'RUN SQL'}
              </button>
            </div>
            <textarea
              value={sqlQuery}
              onChange={(e) => setSqlQuery(e.target.value)}
              rows={4}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                background: '#0d111a',
                color: '#f8fafc',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: 10,
                padding: 12,
                fontFamily: 'monospace',
                fontSize: 12,
                marginBottom: 10,
              }}
            />
            <pre
              style={{
                margin: 0,
                padding: 14,
                borderRadius: 10,
                background: '#05070b',
                border: '1px solid rgba(255,255,255,0.08)',
                fontSize: 11,
                color: '#94a3b8',
                maxHeight: 260,
                overflow: 'auto',
              }}
            >
              {sqlResult}
            </pre>
          </section>
        )}
      </div>
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  background: 'rgba(16, 20, 29, 0.9)',
  border: '1px solid rgba(255, 255, 255, 0.1)',
  borderRadius: 18,
  padding: 20,
};

const labelStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#94a3b8',
  fontWeight: 600,
};

const valueStyle: React.CSSProperties = {
  fontSize: 26,
  fontWeight: 700,
  margin: '6px 0 2px',
  color: '#f8fafc',
  fontVariantNumeric: 'tabular-nums',
};

const subStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#64748b',
};

const thStyle: React.CSSProperties = {
  padding: '8px 10px',
  fontWeight: 600,
};

const tdStyle: React.CSSProperties = {
  padding: '10px',
};

const miniBtnStyle: React.CSSProperties = {
  padding: '6px 12px',
  borderRadius: 999,
  border: '1px solid rgba(255,255,255,0.2)',
  background: 'rgba(255,255,255,0.06)',
  color: '#e2e8f0',
  cursor: 'pointer',
  fontSize: 12,
  fontWeight: 600,
};
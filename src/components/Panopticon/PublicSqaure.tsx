import React, { useEffect, useState, useMemo } from 'react';
import type { PublicSource, PublicVoiceItem } from '../../../utils/types';

interface PublicSquarePayload {
  generatedAt: number;
  durationMs: number;
  sources: Record<PublicSource, 'ONLINE' | 'UNCONFIGURED' | 'ERROR'>;
  items: PublicVoiceItem[];
}

const SOURCE_LABELS: Record<'all' | PublicSource, string> = {
  all: 'All Voices',
  hackernews: 'Hacker News',
  bluesky: 'Bluesky',
  mastodon: 'Mastodon',
  x: 'X',
};

export default function PublicSquare(): React.JSX.Element {
  const [data, setData] = useState<PublicSquarePayload | null>(null);
  const [activeLens, setActiveLens] = useState<'all' | PublicSource>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    fetch('/api/panopticon/public-square')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: PublicSquarePayload | null) => {
        if (mounted && json) setData(json);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filteredItems = useMemo(() => {
    if (!data?.items) return [];
    if (activeLens === 'all') return data.items;
    return data.items.filter((item) => item.source === activeLens);
  }, [data, activeLens]);

  const featuredCarousel = useMemo(() => filteredItems.slice(0, 4), [filteredItems]);
  const streamItems = useMemo(() => filteredItems.slice(1), [filteredItems]);

  return (
    <section
      style={{
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif',
        color: '#f5f5f7',
        maxWidth: 960,
        margin: '0 auto',
        padding: '48px 24px 96px',
      }}
    >
      {/* Title & M3 Expressive Wavy Pulse Header */}
      <header style={{ marginBottom: 28 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div>
            <h1 style={{ fontSize: 34, fontWeight: 700, letterSpacing: -0.8, margin: 0 }}>
              The Public Square
            </h1>
            <p style={{ fontSize: 15, color: 'rgba(235, 235, 245, 0.6)', margin: '6px 0 0' }}>
              Live public discourse across Hacker News, Bluesky, Mastodon, and X
            </p>
          </div>

          {/* M3 Expressive Wavy Activity Pulse */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <svg width="88" height="16" viewBox="0 0 88 16" fill="none" aria-hidden="true">
              <path
                d="M2 8 Q 10 2, 18 8 T 34 8 T 50 8 T 66 8 T 86 8"
                stroke="#60a5fa"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
            <span style={{ fontSize: 12, fontWeight: 500, color: 'rgba(235, 235, 245, 0.6)' }}>
              {data ? `${data.items.length} active threads` : 'Syncing pulse'}
            </span>
          </div>
        </div>

        {/* Liquid Glass Refractive Lens Dock */}
        <nav
          aria-label="Public Square Lenses"
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            gap: 6,
            marginTop: 22,
            padding: 6,
            borderRadius: 9999,
            background: 'rgba(255, 255, 255, 0.06)',
            backdropFilter: 'blur(24px) saturate(180%)',
            WebkitBackdropFilter: 'blur(24px) saturate(180%)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 10px 30px rgba(0, 0, 0, 0.28)',
          }}
        >
          {(Object.keys(SOURCE_LABELS) as Array<'all' | PublicSource>).map((lens) => {
            const active = activeLens === lens;
            const status = lens === 'all' ? 'ONLINE' : data?.sources?.[lens] ?? 'ONLINE';
            return (
              <button
                key={lens}
                type="button"
                onClick={() => setActiveLens(lens)}
                style={{
                  border: 'none',
                  borderRadius: 9999,
                  padding: '8px 16px',
                  fontSize: 13,
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  transition: 'all 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                  color: active ? '#0b0d12' : 'rgba(245, 245, 247, 0.82)',
                  background: active
                    ? 'linear-gradient(180deg, rgba(255,255,255,0.96), rgba(235,240,250,0.88))'
                    : 'transparent',
                  boxShadow: active ? '0 4px 14px rgba(255, 255, 255, 0.22)' : 'none',
                }}
              >
                {lens !== 'all' && (
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 999,
                      background:
                        status === 'ONLINE'
                          ? '#34d399'
                          : status === 'UNCONFIGURED'
                            ? '#94a3b8'
                            : '#fbbf24',
                    }}
                  />
                )}
                {SOURCE_LABELS[lens]}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Material 3 Multi-Browse Hero Carousel (Top Public Signals) */}
      {!loading && featuredCarousel.length > 0 && (
        <div
          style={{
            display: 'flex',
            gap: 14,
            overflowX: 'auto',
            scrollSnapType: 'x mandatory',
            paddingBottom: 12,
            marginBottom: 28,
          }}
        >
          {featuredCarousel.map((item, idx) => (
            <a
              key={item.id}
              href={item.url}
              target="_blank"
              rel="noreferrer"
              style={{
                flex: idx === 0 ? '0 0 58%' : '0 0 34%',
                minWidth: 260,
                scrollSnapAlign: 'start',
                textDecoration: 'none',
                color: 'inherit',
                borderRadius: 28,
                padding: '22px 24px',
                background: 'linear-gradient(145deg, rgba(255,255,255,0.10), rgba(255,255,255,0.03))',
                backdropFilter: 'blur(20px)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.16)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 12,
                  color: 'rgba(235, 235, 245, 0.6)',
                }}
              >
                <span style={{ fontWeight: 600, color: '#93c5fd' }}>{SOURCE_LABELS[item.source]}</span>
                <span>{item.handle}</span>
              </div>
              <div style={{ fontSize: idx === 0 ? 19 : 16, fontWeight: 600, lineHeight: 1.35 }}>
                {item.title || item.body}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'rgba(235, 235, 245, 0.55)',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {item.score.toLocaleString()} reactions · {item.replies.toLocaleString()} replies
              </div>
            </a>
          ))}
        </div>
      )}

      {/* Inset Hairline Discourse Stream + JIT Dynamic Island Expansion */}
      <div style={{ borderTop: '0.5px solid rgba(255, 255, 255, 0.14)' }}>
        {loading ? (
          <div style={{ padding: '32px 0', color: 'rgba(235, 235, 245, 0.55)', fontSize: 14 }}>
            Tuning into The Public Square...
          </div>
        ) : (
          streamItems.map((item) => {
            const isExpanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                onClick={() => setExpandedId(isExpanded ? null : item.id)}
                style={{
                  padding: '18px 8px',
                  borderBottom: '0.5px solid rgba(255, 255, 255, 0.12)',
                  cursor: 'pointer',
                  transition: 'background 180ms ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                    <span style={{ fontWeight: 600, color: '#f5f5f7' }}>{item.author}</span>
                    <span style={{ color: 'rgba(235, 235, 245, 0.5)' }}>{item.handle}</span>
                    <span style={{ color: 'rgba(235, 235, 245, 0.35)' }}>·</span>
                    <span style={{ color: '#93c5fd', fontWeight: 500 }}>{SOURCE_LABELS[item.source]}</span>
                  </div>
                  <span
                    style={{
                      fontSize: 12,
                      color: 'rgba(235, 235, 245, 0.48)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                <p style={{ margin: '8px 0 0', fontSize: 15, lineHeight: 1.5, color: 'rgba(245, 245, 247, 0.9)' }}>
                  {item.title ? `${item.title} — ${item.body}` : item.body}
                </p>

                {/* JIT Dynamic Island Pill Expansion */}
                {isExpanded && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      marginTop: 14,
                      padding: '12px 16px',
                      borderRadius: 20,
                      background: 'rgba(255, 255, 255, 0.08)',
                      backdropFilter: 'blur(20px)',
                      border: '1px solid rgba(255, 255, 255, 0.16)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 12,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 13,
                        color: 'rgba(235, 235, 245, 0.72)',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {item.score.toLocaleString()} reactions · {item.replies.toLocaleString()} replies
                    </span>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        padding: '6px 14px',
                        borderRadius: 9999,
                        background: '#f5f5f7',
                        color: '#0b0d12',
                        fontSize: 12,
                        fontWeight: 600,
                        textDecoration: 'none',
                      }}
                    >
                      Open Thread ↗
                    </a>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
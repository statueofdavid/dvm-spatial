import React, { useState, useEffect, useCallback } from 'react';
import { Difficulty } from './GameTypes';
import { STICKER_SPECS, StickerSpec } from '../../../data/StickerPack';

interface VictoryOverlayProps {
  onReset: () => void;
  onClose: () => void;
  onNextStep?: () => void;
  lightMode?: boolean;
  difficulty?: Difficulty;
}

export const VictoryOverlay: React.FC<VictoryOverlayProps> = ({
  onReset,
  onClose,
  onNextStep,
  lightMode = false,
  difficulty = 'easy',
}) => {
  const [stickerUrls, setStickerUrls] = useState<{ spec: StickerSpec; url: string }[]>([]);
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    const size = 512;
    const generated = STICKER_SPECS.map((spec) => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        spec.render(ctx, size);
      }
      return { spec, url: canvas.toDataURL('image/png') };
    });
    setStickerUrls(generated);

    try {
      localStorage.setItem(
        'declared_cube_trophy',
        JSON.stringify({
          unlockedAt: new Date().toISOString(),
          difficulty,
          stickers: STICKER_SPECS.map((s) => s.id),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [difficulty]);

  const triggerDownload = useCallback((url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, []);

  const handleDownloadAll = () => {
    stickerUrls.forEach(({ spec, url }, idx) => {
      window.setTimeout(() => {
        triggerDownload(url, `declared-space-${spec.id}.png`);
      }, idx * 140);
    });
    setDownloaded(true);
  };

  const handleNextStepClick = () => {
    if (onNextStep) onNextStep();
    onClose();
  };

  const accent = lightMode ? '#d96500' : '#ff810a';
  const secondaryAccent = lightMode ? '#0284c7' : '#00ffff';

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: lightMode ? 'rgba(244, 246, 249, 0.94)' : 'rgba(8, 10, 14, 0.92)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 999999,
        fontFamily: 'monospace',
        padding: '20px',
        boxSizing: 'border-box',
        overflowY: 'auto',
      }}
    >
      <h1
        style={{
          color: secondaryAccent,
          fontSize: 'clamp(1.8rem, 4vw, 2.4rem)',
          margin: '0 0 6px 0',
          letterSpacing: '3px',
          textAlign: 'center',
        }}
      >
        Cube Assembled
      </h1>
      <p
        style={{
          color: lightMode ? '#475569' : '#a1a1aa',
          fontSize: '0.9rem',
          margin: '0 0 20px 0',
          textAlign: 'center',
          maxWidth: '480px',
        }}
      >
        6/6 memories restored ({difficulty.toUpperCase()} mode). Your local sticker pack is unlocked.
      </p>

      <div
        style={{
          width: '100%',
          maxWidth: '500px',
          backgroundColor: lightMode ? '#ffffff' : '#12151c',
          border: `1px solid ${lightMode ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.12)'}`,
          padding: '18px',
          borderRadius: '16px',
          marginBottom: '22px',
          boxShadow: lightMode
            ? '0 16px 36px rgba(15, 23, 42, 0.08)'
            : '0 16px 36px rgba(0, 0, 0, 0.6)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          {stickerUrls.map(({ spec, url }) => (
            <button
              key={spec.id}
              type="button"
              onClick={() => triggerDownload(url, `declared-space-${spec.id}.png`)}
              title={`Download ${spec.title} sticker`}
              style={{
                background: lightMode ? '#f8fafc' : '#0b0e14',
                border: `1px solid ${lightMode ? 'rgba(15, 23, 42, 0.1)' : 'rgba(255, 255, 255, 0.1)'}`,
                borderRadius: '12px',
                padding: '8px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <img
                src={url}
                alt={spec.title}
                style={{ width: '68px', height: '68px', objectFit: 'contain' }}
              />
              <span
                style={{
                  fontSize: '10px',
                  color: lightMode ? '#334155' : '#cbd5e1',
                  fontFamily: 'monospace',
                }}
              >
                {spec.title}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleDownloadAll}
          style={{
            width: '100%',
            background: accent,
            border: 'none',
            color: '#fff',
            fontWeight: 'bold',
            padding: '12px 18px',
            fontFamily: 'monospace',
            fontSize: '0.9rem',
            letterSpacing: '1px',
            cursor: 'pointer',
            borderRadius: '10px',
          }}
        >
          {downloaded ? '✓ Downloaded 6-Sticker Pack (PNGs)' : 'Download All 6 Stickers (.PNG)'}
        </button>
        <p
          style={{
            color: lightMode ? '#64748b' : '#71717a',
            fontSize: '0.75rem',
            margin: '8px 0 0 0',
            textAlign: 'center',
          }}
        >
          Tap any individual sticker to save just that badge, or download the full 6-pack.
        </p>
      </div>

      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button
          type="button"
          onClick={onReset}
          style={{
            background: 'transparent',
            border: `1px solid ${accent}`,
            color: accent,
            padding: '10px 20px',
            fontSize: '0.85rem',
            fontFamily: 'monospace',
            cursor: 'pointer',
            borderRadius: '999px',
          }}
        >
          Rescramble Cube
        </button>

        <button
          type="button"
          onClick={handleNextStepClick}
          style={{
            background: lightMode ? 'rgba(2, 132, 199, 0.1)' : 'rgba(0, 255, 255, 0.1)',
            border: `1px solid ${secondaryAccent}`,
            color: secondaryAccent,
            padding: '10px 20px',
            fontSize: '0.85rem',
            fontFamily: 'monospace',
            cursor: 'pointer',
            borderRadius: '999px',
          }}
        >
          Continue Story →
        </button>
      </div>
    </div>
  );
};
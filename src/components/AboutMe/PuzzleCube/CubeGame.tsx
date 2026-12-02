import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment } from '@react-three/drei';
import { useDrag } from '@use-gesture/react';

import {
  Piece,
  Difficulty,
  PieceShape,
  CubeGameProps,
  FaceHoverState,
  FaceHoverStatus,
} from './GameTypes';
import { PuzzleSVG } from './PuzzlePieces';
import { DropController } from './DropController';
import { BlankCube } from './BlankCube';
import { VictoryOverlay } from './VictoryOverlay';

const getPieceShape = (idx: number): 'corner' | 'edge' | 'center' => {
  if ([0, 2, 6, 8].includes(idx)) return 'corner';
  if ([1, 3, 5, 7].includes(idx)) return 'edge';
  return 'center';
};

const SHAPE_OPTIONS: { value: PieceShape; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'corner', label: 'Corners' },
  { value: 'edge', label: 'Edges' },
  { value: 'center', label: 'Centers' },
];

const CubeGame: React.FC<CubeGameProps> = ({
  onClose,
  images,
  onNextStep,
  lightMode = false,
}) => {
  const [facePieces, setFacePieces] = useState<Record<number, Piece[]>>(() => {
    const saved = sessionStorage.getItem('cubeGame_facePieces');
    if (!saved) return { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [] };

    const parsed: Record<number, Piece[]> = JSON.parse(saved);
    Object.keys(parsed).forEach((faceIdStr) => {
      const faceId = Number(faceIdStr);
      const pieces = parsed[faceId];
      if (pieces.length > 0) {
        const baseImgIdx = pieces[0].imgIdx;
        const hasMixed = pieces.some((p) => p.imgIdx !== baseImgIdx);
        if (hasMixed) parsed[faceId] = [];
      }
    });
    return parsed;
  });

  const [trayPieces, setTrayPieces] = useState<Piece[]>(() => {
    const saved = sessionStorage.getItem('cubeGame_trayPieces');
    if (saved) return JSON.parse(saved);

    const pieces: Piece[] = [];
    if (images) {
      images.forEach((img, imgIdx) => {
        for (let i = 0; i < 9; i++) {
          pieces.push({ imgIdx, pieceIdx: i, src: img.src });
        }
      });
      pieces.sort(() => Math.random() - 0.5);
    }
    return pieces;
  });

  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [activeFilter, setActiveFilter] = useState<number | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<PieceShape>('all');
  const [selectedPiece, setSelectedPiece] = useState<Piece | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState<{
    text: string;
    tone: 'warn' | 'celebrate';
  } | null>(null);

  const [ghostPos, setGhostPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredFaceId, setHoveredFaceId] = useState<number | null>(null);
  const [dropEvent, setDropEvent] = useState<{ x: number; y: number; piece: Piece } | null>(null);
  const draggedPieceRef = useRef<Piece | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showFeedback = useCallback((text: string, tone: 'warn' | 'celebrate' = 'warn') => {
    setFeedbackToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setFeedbackToast(null);
    }, 2800);
  }, []);

  const isGameWon = Object.values(facePieces).every((pieces) => pieces.length === 9);

  useEffect(() => {
    sessionStorage.setItem('cubeGame_facePieces', JSON.stringify(facePieces));
  }, [facePieces]);

  useEffect(() => {
    sessionStorage.setItem('cubeGame_trayPieces', JSON.stringify(trayPieces));
  }, [trayPieces]);

  useEffect(() => {
    window.history.pushState({ modal: 'cubeGame' }, '');
    const handlePopState = () => onClose();
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [onClose]);

  useEffect(() => {
    if (difficulty === 'medium') setActiveFilter('all');
    if (difficulty === 'hard') {
      setActiveFilter('all');
      setTypeFilter('all');
    }
  }, [difficulty]);

  const validatePieceForFace = useCallback(
    (faceId: number, piece: Piece): { valid: boolean; reason?: string } => {
      const currentFacePieces = facePieces[faceId] || [];

      if (currentFacePieces.length === 9) {
        return { valid: false, reason: 'That side is already completed!' };
      }

      if (currentFacePieces.length > 0 && currentFacePieces[0].imgIdx !== piece.imgIdx) {
        return {
          valid: false,
          reason: `Side locked to Photo #${currentFacePieces[0].imgIdx + 1} — rotate to an open side.`,
        };
      }

      const claimedFaceEntry = Object.entries(facePieces).find(
        ([otherFaceId, pieces]) =>
          Number(otherFaceId) !== faceId && pieces.length > 0 && pieces[0].imgIdx === piece.imgIdx
      );

      if (claimedFaceEntry) {
        return {
          valid: false,
          reason: `Photo #${piece.imgIdx + 1} is already started on another side.`,
        };
      }

      if (currentFacePieces.some((p) => p.pieceIdx === piece.pieceIdx)) {
        return { valid: false, reason: 'That puzzle slot is already placed.' };
      }

      return { valid: true };
    },
    [facePieces]
  );

  const hoverState: FaceHoverState | null = useMemo(() => {
    const activePiece = draggedPieceRef.current || selectedPiece;
    if (hoveredFaceId === null || !activePiece) return null;
    if (difficulty === 'hard') return null;

    const check = validatePieceForFace(hoveredFaceId, activePiece);
    const status: FaceHoverStatus = check.valid ? 'valid' : 'invalid';
    return { faceId: hoveredFaceId, status };
  }, [hoveredFaceId, selectedPiece, difficulty, validatePieceForFace]);

  const bindDrag = useDrag(({ active, tap, xy: [x, y], args: [piece] }) => {
    if (tap) {
      setSelectedPiece((prev) =>
        prev?.imgIdx === piece.imgIdx && prev?.pieceIdx === piece.pieceIdx ? null : piece
      );
      return;
    }

    if (active) {
      draggedPieceRef.current = piece;
      setSelectedPiece(piece);
      setGhostPos({ x, y });
    } else {
      if (draggedPieceRef.current) {
        setDropEvent({ x, y, piece: draggedPieceRef.current });
      }
      setTimeout(() => {
        draggedPieceRef.current = null;
      }, 50);
      setGhostPos(null);
    }
  });

  const handlePieceDrop = useCallback(
    (faceId: number, piece: Piece) => {
      const check = validatePieceForFace(faceId, piece);

      if (!check.valid) {
        if ((difficulty === 'easy' || difficulty === 'medium') && check.reason) {
          showFeedback(check.reason, 'warn');
        }
        return;
      }

      const nextCount = (facePieces[faceId]?.length || 0) + 1;

      setFacePieces((prev) => {
        const currentFacePieces = prev[faceId] || [];
        return { ...prev, [faceId]: [...currentFacePieces, piece] };
      });

      setTrayPieces((trayPrev) =>
        trayPrev.filter((p) => !(p.imgIdx === piece.imgIdx && p.pieceIdx === piece.pieceIdx))
      );

      setSelectedPiece(null);

      // Mini-milestone celebration whenever 1 of the 6 faces reaches 9/9
      if (nextCount === 9) {
        const completedCount =
          Object.values(facePieces).filter((arr) => arr.length === 9).length + 1;
        const caption = images[piece.imgIdx]?.caption;
        showFeedback(
          caption
            ? `Memory ${completedCount}/6 Unlocked: ${caption}`
            : `Memory ${completedCount}/6 Unlocked! (${6 - completedCount} sides remaining)`,
          'celebrate'
        );
      }
    },
    [validatePieceForFace, difficulty, facePieces, images, showFeedback]
  );

  const handleFaceClick = useCallback(
    (faceId: number) => {
      if (!selectedPiece) return;
      handlePieceDrop(faceId, selectedPiece);
    },
    [selectedPiece, handlePieceDrop]
  );

  const clearDropEvent = useCallback(() => setDropEvent(null), []);

  const totalPlaced = Object.values(facePieces).reduce((acc, arr) => acc + arr.length, 0);
  const completedFacesCount = Object.values(facePieces).filter((arr) => arr.length === 9).length;
  const progressPercent = Math.round((totalPlaced / 54) * 100);

  const photoStatuses = useMemo(() => {
    const map = new Map<number, { placed: number; completed: boolean }>();
    Object.values(facePieces).forEach((pieces) => {
      if (pieces.length > 0) {
        map.set(pieces[0].imgIdx, {
          placed: pieces.length,
          completed: pieces.length === 9,
        });
      }
    });
    return map;
  }, [facePieces]);

  const displayedPieces = trayPieces.filter((p) => {
    const matchImage = activeFilter === 'all' || p.imgIdx === activeFilter;
    const matchType = typeFilter === 'all' || getPieceShape(p.pieceIdx) === typeFilter;
    return matchImage && matchType;
  });

  const handleResetCube = () => {
    sessionStorage.removeItem('cubeGame_facePieces');
    sessionStorage.removeItem('cubeGame_trayPieces');
    setFacePieces({ 0: [], 1: [], 2: [], 3: [], 4: [], 5: [] });
    setSelectedPiece(null);
    setConfirmReset(false);

    const pieces: Piece[] = [];
    if (images) {
      images.forEach((img, imgIdx) => {
        for (let i = 0; i < 9; i++) {
          pieces.push({ imgIdx, pieceIdx: i, src: img.src });
        }
      });
      pieces.sort(() => Math.random() - 0.5);
    }
    setTrayPieces(pieces);
  };

  // Theme tokens synced with App.tsx lightMode
  const bgMain = lightMode ? '#f2f4f8' : '#090b0f';
  const bgSurface = lightMode ? '#ffffff' : '#11141c';
  const borderSubtle = lightMode ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.12)';
  const textPrimary = lightMode ? '#0f172a' : '#f1f5f9';
  const textMuted = lightMode ? '#475569' : '#94a3b8';
  const accent = lightMode ? '#d96500' : '#ff810a';

  const pillButtonStyle = (isActive: boolean, customAccent = accent): React.CSSProperties => ({
    background: isActive
      ? lightMode
        ? 'rgba(217, 101, 0, 0.14)'
        : 'rgba(255, 129, 10, 0.2)'
      : lightMode
      ? 'rgba(15, 23, 42, 0.04)'
      : 'rgba(255, 255, 255, 0.05)',
    border: `1px solid ${isActive ? customAccent : borderSubtle}`,
    color: isActive ? customAccent : textPrimary,
    minHeight: '36px',
    padding: '6px 14px',
    borderRadius: '999px',
    cursor: 'pointer',
    fontFamily: 'monospace',
    fontSize: '12px',
    fontWeight: isActive ? 700 : 500,
    letterSpacing: '0.4px',
    transition: 'all 0.18s ease',
    whiteSpace: 'nowrap',
  });

  const toolbarHeight = difficulty === 'hard' ? 0 : difficulty === 'easy' ? 88 : 46;
  const trayHeight = 112;

  const gameUI = (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        backgroundColor: bgMain,
        color: textPrimary,
        touchAction: 'none',
        transition: 'background-color 0.3s ease',
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      {/* TOP HUD */}
      <header
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          padding: '14px 18px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          boxSizing: 'border-box',
          background: lightMode
            ? 'linear-gradient(to bottom, rgba(242,244,248,0.96), rgba(242,244,248,0.8))'
            : 'linear-gradient(to bottom, rgba(9,11,15,0.96), rgba(9,11,15,0.8))',
          zIndex: 10,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          {/* Difficulty Segmented Pills */}
          <div role="group" aria-label="Difficulty level" style={{ display: 'flex', gap: '6px' }}>
            {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={difficulty === level}
                onClick={() => setDifficulty(level)}
                style={pillButtonStyle(difficulty === level)}
              >
                {level.charAt(0).toUpperCase() + level.slice(1)}
              </button>
            ))}
          </div>

          {/* 6-Side Milestone Pips + Reset / Exit */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              title={`${completedFacesCount} of 6 sides completed (${totalPlaced}/54 pieces)`}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '999px',
                background: lightMode ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.05)',
                border: `1px solid ${borderSubtle}`,
              }}
            >
              {[0, 1, 2, 3, 4, 5].map((faceIdx) => {
                const count = facePieces[faceIdx]?.length || 0;
                const done = count === 9;
                const started = count > 0;
                return (
                  <span
                    key={faceIdx}
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '2px',
                      backgroundColor: done
                        ? '#10b981'
                        : started
                        ? accent
                        : lightMode
                        ? '#cbd5e1'
                        : '#334155',
                      transition: 'background-color 0.25s ease',
                    }}
                  />
                );
              })}
              <span
                style={{
                  color: textMuted,
                  fontSize: '11px',
                  fontFamily: 'monospace',
                  marginLeft: '6px',
                }}
              >
                {completedFacesCount}/6
              </span>
            </div>

            {confirmReset ? (
              <>
                <button
                  type="button"
                  onClick={handleResetCube}
                  style={{
                    ...pillButtonStyle(true, '#ef4444'),
                    background: 'rgba(239, 68, 68, 0.18)',
                  }}
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  style={pillButtonStyle(false)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                style={{
                  ...pillButtonStyle(false),
                  borderColor: 'rgba(239, 68, 68, 0.45)',
                  color: lightMode ? '#dc2626' : '#f87171',
                }}
              >
                Reset
              </button>
            )}

            <button
              type="button"
              onClick={() => window.history.back()}
              style={{
                ...pillButtonStyle(false, accent),
                borderColor: accent,
                color: accent,
              }}
            >
              Exit
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div
          role="progressbar"
          aria-valuenow={totalPlaced}
          aria-valuemin={0}
          aria-valuemax={54}
          style={{
            width: '100%',
            height: '4px',
            backgroundColor: lightMode ? '#cbd5e1' : '#1e293b',
            borderRadius: '999px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${progressPercent}%`,
              backgroundColor: accent,
              transition: 'width 0.3s ease',
            }}
          />
        </div>
      </header>

      {/* ONBOARDING HINT / MILESTONE & REJECTION BANNER */}
      <div
        aria-live="polite"
        style={{
          position: 'absolute',
          top: '76px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 12,
          pointerEvents: 'none',
          width: '92%',
          maxWidth: '560px',
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        {feedbackToast ? (
          <div
            style={{
              background:
                feedbackToast.tone === 'celebrate'
                  ? lightMode
                    ? 'rgba(209, 250, 229, 0.96)'
                    : 'rgba(6, 78, 59, 0.94)'
                  : lightMode
                  ? 'rgba(254, 226, 226, 0.96)'
                  : 'rgba(69, 10, 10, 0.94)',
              border: `1px solid ${feedbackToast.tone === 'celebrate' ? '#10b981' : '#ef4444'}`,
              color:
                feedbackToast.tone === 'celebrate'
                  ? lightMode
                    ? '#065f46'
                    : '#a7f3d0'
                  : lightMode
                  ? '#991b1b'
                  : '#fecaca',
              padding: '8px 16px',
              borderRadius: '999px',
              fontFamily: 'monospace',
              fontSize: '12px',
              textAlign: 'center',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
            }}
          >
            {feedbackToast.text}
          </div>
        ) : (
          <div
            style={{
              background: lightMode ? 'rgba(255, 255, 255, 0.88)' : 'rgba(17, 20, 28, 0.85)',
              border: `1px solid ${borderSubtle}`,
              color: textMuted,
              padding: '6px 14px',
              borderRadius: '999px',
              fontFamily: 'monospace',
              fontSize: '11px',
              textAlign: 'center',
            }}
          >
            {selectedPiece
              ? `Selected Photo #${selectedPiece.imgIdx + 1} — tap or drop onto a cube face`
              : totalPlaced === 0
              ? 'Goal: Assemble 6 memories (9 pieces each) to unlock the reward • Drag background to rotate'
              : `Drag or tap pieces to complete all 6 sides (${54 - totalPlaced} pieces left)`}
          </div>
        )}
      </div>

      {/* 3D CUBE STAGE */}
      <div
        style={{
          position: 'absolute',
          top: '68px',
          bottom: `${trayHeight + toolbarHeight}px`,
          left: 0,
          right: 0,
          zIndex: 1,
        }}
      >
        <Canvas camera={{ position: [0, 0, 6], fov: 50 }} dpr={[1, 2]}>
          <ambientLight intensity={lightMode ? 1.35 : 0.9} />
          <directionalLight position={[8, 12, 10]} intensity={lightMode ? 1.2 : 1.6} />
          <directionalLight position={[-8, -6, -8]} intensity={0.4} />
          <Environment preset={lightMode ? 'studio' : 'city'} />
          <DropController
            dragPos={ghostPos}
            dropEvent={dropEvent}
            onHoverFace={setHoveredFaceId}
            onDrop={handlePieceDrop}
            clearDropEvent={clearDropEvent}
          />
          <BlankCube
            facePieces={facePieces}
            difficulty={difficulty}
            lightMode={lightMode}
            hoverState={hoverState}
            onFaceClick={handleFaceClick}
          />
          <OrbitControls enableZoom={false} enablePan={false} />
        </Canvas>
      </div>

      {/* FILTER TOOLBAR */}
      {difficulty !== 'hard' && (
        <div
          style={{
            position: 'absolute',
            bottom: `${trayHeight}px`,
            left: 0,
            right: 0,
            height: `${toolbarHeight}px`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: '6px',
            padding: '6px 16px',
            borderTop: `1px solid ${borderSubtle}`,
            backgroundColor: bgSurface,
            boxSizing: 'border-box',
            pointerEvents: 'auto',
          }}
        >
          {difficulty === 'easy' && (
            <div
              role="group"
              aria-label="Filter pieces by photo"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                overflowX: 'auto',
                scrollbarWidth: 'none',
                paddingBottom: '2px',
              }}
            >
              <button
                type="button"
                aria-pressed={activeFilter === 'all'}
                onClick={() => setActiveFilter('all')}
                style={{
                  ...pillButtonStyle(activeFilter === 'all'),
                  minHeight: '32px',
                  padding: '4px 12px',
                }}
              >
                All Photos
              </button>

              {images.map((img, idx) => {
                const status = photoStatuses.get(idx);
                const isSelected = activeFilter === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`Filter by Photo ${idx + 1}${status?.completed ? ' (Completed)' : ''}`}
                    onClick={() => setActiveFilter(isSelected ? 'all' : idx)}
                    style={{
                      position: 'relative',
                      flex: '0 0 34px',
                      width: '34px',
                      height: '34px',
                      padding: 0,
                      borderRadius: '8px',
                      border: isSelected
                        ? `2px solid ${accent}`
                        : status?.completed
                        ? '2px solid #10b981'
                        : status
                        ? '2px solid #0ea5e9'
                        : `1px solid ${borderSubtle}`,
                      overflow: 'hidden',
                      cursor: 'pointer',
                      background: bgMain,
                      opacity: status?.completed ? 0.55 : 1,
                    }}
                  >
                    <img
                      src={img.src}
                      alt=""
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                    {status?.completed && (
                      <span
                        style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'rgba(0, 0, 0, 0.55)',
                          color: '#34d399',
                          fontSize: '14px',
                          fontWeight: 'bold',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div
              role="group"
              aria-label="Filter pieces by shape"
              style={{ display: 'flex', gap: '6px', overflowX: 'auto' }}
            >
              {SHAPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={typeFilter === opt.value}
                  onClick={() => setTypeFilter(opt.value)}
                  style={{
                    ...pillButtonStyle(typeFilter === opt.value),
                    minHeight: '30px',
                    padding: '4px 12px',
                    fontSize: '11px',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <span
              style={{
                color: textMuted,
                fontSize: '11px',
                fontFamily: 'monospace',
                whiteSpace: 'nowrap',
              }}
            >
              {displayedPieces.length} in tray
            </span>
          </div>
        </div>
      )}

      {/* PIECE TRAY */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: `${trayHeight}px`,
          borderTop: `1px solid ${borderSubtle}`,
          backgroundColor: lightMode ? '#e8ecf2' : '#06080b',
          display: 'flex',
          alignItems: 'center',
          padding: '0 18px',
          overflowX: 'auto',
          gap: '20px',
          boxSizing: 'border-box',
          pointerEvents: 'auto',
          overscrollBehaviorX: 'none',
        }}
      >
        {displayedPieces.map((piece) => {
          const isSelected =
            selectedPiece?.imgIdx === piece.imgIdx && selectedPiece?.pieceIdx === piece.pieceIdx;

          return (
            <div
              key={`${piece.imgIdx}-${piece.pieceIdx}`}
              {...bindDrag(piece)}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`Photo ${piece.imgIdx + 1}, ${getPieceShape(piece.pieceIdx)} piece`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedPiece((prev) => (isSelected ? null : piece));
                }
              }}
              style={{
                flex: '0 0 78px',
                height: '78px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'grab',
                touchAction: 'none',
                borderRadius: '10px',
                outline: isSelected ? `2px solid ${lightMode ? '#0284c7' : '#00ffff'}` : 'none',
                outlineOffset: '4px',
                transform: isSelected ? 'scale(1.08)' : 'scale(1)',
                transition: 'transform 0.15s ease',
              }}
            >
              <PuzzleSVG piece={piece} />
            </div>
          );
        })}
      </div>

      {/* DRAG GHOST */}
      {ghostPos && draggedPieceRef.current && (
        <div
          style={{
            position: 'fixed',
            top: ghostPos.y - 40,
            left: ghostPos.x - 40,
            width: '80px',
            height: '80px',
            pointerEvents: 'none',
            zIndex: 9999999,
          }}
        >
          <PuzzleSVG piece={draggedPieceRef.current} />
        </div>
      )}

      {isGameWon && (
        <VictoryOverlay
          onReset={handleResetCube}
          onClose={onClose}
          onNextStep={onNextStep}
          lightMode={lightMode}
        />
      )}
    </div>
  );

  return createPortal(gameUI, document.body);
};

export default CubeGame;
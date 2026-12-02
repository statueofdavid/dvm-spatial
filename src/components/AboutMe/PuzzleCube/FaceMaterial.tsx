import React, { useState, useEffect } from 'react';
import * as THREE from 'three';
import { Piece, Difficulty } from './GameTypes';
import { get3x3PuzzlePath } from '../util/PuzzleMath';

interface FaceMaterialProps {
  faceId: number;
  isLocked: boolean;
  placedPieces: Piece[];
  difficulty: Difficulty;
  lightMode?: boolean;
  hoverStatus?: 'valid' | 'invalid' | null;
}

export const FaceMaterial: React.FC<FaceMaterialProps> = ({
  faceId,
  isLocked,
  placedPieces,
  difficulty,
  lightMode = false,
  hoverStatus = null,
}) => {
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(null);

  useEffect(() => {
    const pieceCount = placedPieces.length;
    const isCompleted = pieceCount === 9;

    if (pieceCount === 0) {
      setTexture(null);
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = 512 / 300;
    const baseSrc = placedPieces[0].src;

    // COMPLETED BRANCH: Crisp, seamless full photograph
    if (isCompleted) {
      const fullImg = new Image();
      if (baseSrc.startsWith('http://') || baseSrc.startsWith('https://')) {
        fullImg.crossOrigin = 'anonymous';
      }

      const applyFullTexture = () => {
        ctx.clearRect(0, 0, 512, 512);
        ctx.drawImage(fullImg, 0, 0, 512, 512);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        setTexture(tex);
      };

      fullImg.onload = applyFullTexture;
      fullImg.src = baseSrc;
      if (fullImg.complete && fullImg.naturalHeight !== 0) {
        applyFullTexture();
      }
      return;
    }

    // IN-PROGRESS BRANCH: Sleek slate/alabaster surface + ghosted reference + jigsaw pieces
    const showGhostPreview = difficulty === 'easy' || difficulty === 'medium';
    const uniqueSrcs = Array.from(new Set(placedPieces.map((p) => p.src)));
    const loadedMap = new Map<string, HTMLImageElement>();
    let loadedImages = 0;

    const renderComposite = () => {
      ctx.fillStyle = lightMode ? '#e4e7ec' : '#13161c';
      ctx.fillRect(0, 0, 512, 512);

      // Faint ghosted full-photo reference guide for Easy & Medium modes
      const guideImg = loadedMap.get(baseSrc);
      if (showGhostPreview && guideImg) {
        ctx.save();
        ctx.globalAlpha = difficulty === 'easy' ? 0.28 : 0.15;
        ctx.filter = 'grayscale(30%)';
        ctx.drawImage(guideImg, 0, 0, 512, 512);
        ctx.restore();
      }

      // Subtle architectural 3x3 guide grid in Easy/Medium
      if (showGhostPreview) {
        ctx.save();
        ctx.strokeStyle = lightMode ? 'rgba(15, 23, 42, 0.1)' : 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1.5;
        const cell = 512 / 3;
        ctx.strokeRect(cell, 0, cell, 512);
        ctx.strokeRect(0, cell, 512, cell);
        ctx.restore();
      }

      // Draw each snapped puzzle piece with refined hairline seams
      placedPieces.forEach((p) => {
        const img = loadedMap.get(p.src);
        if (!img) return;

        ctx.save();
        ctx.scale(scale, scale);
        const row = Math.floor(p.pieceIdx / 3);
        const col = p.pieceIdx % 3;

        ctx.translate(col * 100, row * 100);
        const path = new Path2D(get3x3PuzzlePath(p.pieceIdx));
        ctx.clip(path);

        ctx.drawImage(img, -col * 100, -row * 100, 300, 300);

        ctx.strokeStyle = lightMode ? 'rgba(255, 129, 10, 0.85)' : 'rgba(255, 160, 64, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.stroke(path);
        ctx.restore();
      });

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      setTexture(tex);
    };

    uniqueSrcs.forEach((src) => {
      const img = new Image();
      if (src.startsWith('http://') || src.startsWith('https://')) {
        img.crossOrigin = 'anonymous';
      }

      const onReady = () => {
        loadedMap.set(src, img);
        loadedImages++;
        if (loadedImages === uniqueSrcs.length) {
          renderComposite();
        }
      };

      img.onload = onReady;
      img.onerror = onReady;
      img.src = src;

      if (img.complete && img.naturalHeight !== 0) {
        onReady();
      }
    });
  }, [placedPieces, faceId, isLocked, difficulty, lightMode]);

  const baseColor = texture
    ? hoverStatus === 'valid'
      ? '#dcfce7'
      : hoverStatus === 'invalid'
      ? '#fee2e2'
      : '#ffffff'
    : hoverStatus === 'valid'
    ? lightMode
      ? '#bae6fd'
      : '#0c3547'
    : hoverStatus === 'invalid'
    ? lightMode
      ? '#fecaca'
      : '#3f1515'
    : lightMode
    ? '#e2e6ed'
    : '#14171f';

  return (
    <meshPhysicalMaterial
      key={texture ? texture.uuid : `blank-${faceId}-${lightMode}`}
      color={baseColor}
      map={texture || null}
      roughness={texture ? 0.35 : 0.22}
      metalness={texture ? 0.05 : 0.15}
      clearcoat={0.45}
      clearcoatRoughness={0.2}
      transparent={!texture}
      opacity={texture ? 1 : hoverStatus ? 0.94 : 0.88}
      side={THREE.FrontSide}
    />
  );
};
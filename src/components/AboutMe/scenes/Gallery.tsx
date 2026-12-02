import React, { useState, useCallback } from 'react';
import { StoryStep } from '../../../data/StorySteps';
import { useViewportTier } from '../../../hooks/useViewportTier';
import CubeGame from '../PuzzleCube/CubeGame';
import { TabletCarousel } from './TabletCarousel';
import { DesktopScatterCloud } from './DesktopScatterCloud';
import { PhotoLightbox, SelectedPhoto } from './PhotoLightBox';
import './style/Gallery.css';

interface GalleryProps {
  lightMode?: boolean;
  progress: number;
  step: StoryStep;
  isExiting?: boolean;
  isEntering?: boolean;
  exitFactor?: number;
}

const Gallery: React.FC<GalleryProps> = ({
  lightMode = false,
  progress,
  step,
  isExiting = false,
  isEntering = false,
  exitFactor = 0,
}) => {
  const [showCubeGame, setShowCube] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<SelectedPhoto | null>(null);
  const viewportTier = useViewportTier();

  const safeImages = step?.images || [];

  const handleSelectPhoto = useCallback(
    (src: string, index: number) => {
      setSelectedPhoto({ src, index, total: safeImages.length });
    },
    [safeImages.length]
  );

  if (!step?.images) return null;

  // Keep opacity at 1 while SceneDirector manages crossfade via isEntering / isExiting
  const fadeOpacity = isEntering
    ? 1
    : isExiting
    ? Math.max(0, 1 - exitFactor)
    : progress < 0.08
    ? progress / 0.08
    : 1;

  const ctaLabel =
    viewportTier === 'desktop' ? 'Play Photos Piece Paster' : 'Play Puzzle Piece Paster';

  return (
    <>
      <div
        className={`layer-priorities gallery-tier-${viewportTier}`}
        style={{ opacity: viewportTier === 'desktop' && isExiting ? 1 : fadeOpacity }}
      >
        <div className="gallery-layout">
          {viewportTier === 'tablet' && (
            <TabletCarousel
              images={safeImages}
              paused={Boolean(selectedPhoto || showCubeGame)}
              onSelectPhoto={handleSelectPhoto}
            />
          )}

          {viewportTier === 'desktop' && (
            <DesktopScatterCloud
              images={safeImages}
              progress={progress}
              isExiting={isExiting}
              exitFactor={exitFactor}
              onSelectPhoto={handleSelectPhoto}
            />
          )}

          <div
            className="parallax-text gallery-narrative"
            style={{ opacity: isExiting ? Math.max(0, 1 - exitFactor) : 1 }}
          >
            <p className="large-quip">{step.text}</p>
            <button
              type="button"
              className="puzzle-cta-btn"
              onClick={() => setShowCube(true)}
            >
              {ctaLabel}
            </button>
          </div>
        </div>
      </div>

      <PhotoLightbox photo={selectedPhoto} onClose={() => setSelectedPhoto(null)} />

      {showCubeGame && (
        <CubeGame lightMode={lightMode} onClose={() => setShowCube(false)} images={safeImages} />
      )}
    </>
  );
};

export default Gallery;
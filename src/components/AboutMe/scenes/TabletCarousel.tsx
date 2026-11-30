import React, { useRef, useState, useEffect, useCallback } from 'react';
import { StoryImage } from '../../../data/StorySteps';

interface TabletCarouselProps {
  images: StoryImage[];
  paused: boolean;
  onSelectPhoto: (src: string, index: number) => void;
}

export const TabletCarousel: React.FC<TabletCarouselProps> = ({
  images,
  onSelectPhoto,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [itemMetrics, setItemMetrics] = useState<Array<{ focus: number; offset: number }>>([]);
  const isPointerDownRef = useRef(false);
  const startXRef = useRef(0);
  const startScrollLeftRef = useRef(0);
  const dragDistRef = useRef(0);

  // Compute each item's proximity to the M3 Hero focal point (start-aligned with left padding)
  const updateMetrics = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    const trackRect = track.getBoundingClientRect();
    // M3 Hero focal zone sits near the leading edge of the track
    const focalX = trackRect.left + Math.min(180, trackRect.width * 0.34);
    const maxDist = Math.max(240, trackRect.width * 0.68);

    const cards = Array.from(track.querySelectorAll<HTMLElement>('.m3-carousel-item'));
    const nextMetrics = cards.map((card) => {
      const rect = card.getBoundingClientRect();
      const cardCenter = rect.left + rect.width / 2;
      const signedDist = cardCenter - focalX;
      const normalized = Math.min(1, Math.abs(signedDist) / maxDist);
      // Smooth ease-out curve: 1 = Hero, ~0.45 = Medium, 0 = Small peek
      const focus = Math.pow(1 - normalized, 1.35);
      return {
        focus,
        offset: Math.max(-1, Math.min(1, signedDist / maxDist)),
      };
    });

    setItemMetrics(nextMetrics);
  }, []);

  useEffect(() => {
    updateMetrics();
    window.addEventListener('resize', updateMetrics);
    return () => window.removeEventListener('resize', updateMetrics);
  }, [images.length, updateMetrics]);

  // Support mouse/pen drag alongside native touch swipe
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return; // Native touch scroll handles touch directly
    const track = trackRef.current;
    if (!track) return;
    isPointerDownRef.current = true;
    startXRef.current = e.clientX;
    startScrollLeftRef.current = track.scrollLeft;
    dragDistRef.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current || !trackRef.current) return;
    const dx = e.clientX - startXRef.current;
    dragDistRef.current = Math.abs(dx);
    trackRef.current.scrollLeft = startScrollLeftRef.current - dx;
  };

  const handlePointerUp = () => {
    isPointerDownRef.current = false;
  };

  return (
    <div className="m3-carousel-wrapper">
      <div
        ref={trackRef}
        className="m3-carousel-track"
        onScroll={updateMetrics}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {images.map((img, idx) => {
          const metric = itemMetrics[idx] ?? { focus: idx === 0 ? 1 : 0.35, offset: 0 };
          // Interpolate width between Small peek (58px) and Hero focal card (268px)
          const itemWidth = Math.round(58 + metric.focus * 210);
          const isHero = metric.focus > 0.72;
          // Internal parallax shift (M3 visual motion inside container)
          const parallaxX = Math.round(metric.offset * -22);

          return (
            <button
              key={idx}
              type="button"
              className={`m3-carousel-item ${isHero ? 'is-hero' : ''}`}
              style={{ flexBasis: `${itemWidth}px`, width: `${itemWidth}px` }}
              onClick={() => {
                if (dragDistRef.current <= 6) {
                  onSelectPhoto(img.src, idx);
                }
              }}
              aria-label={`Inspect photo ${idx + 1}`}
            >
              <img
                src={img.src}
                alt={`Gallery artifact ${idx + 1}`}
                className="m3-carousel-img"
                draggable={false}
                style={{
                  transform: `translate3d(${parallaxX}px, 0, 0) scale(1.18)`,
                }}
              />
              <span
                className="m3-carousel-badge"
                style={{ opacity: Math.max(0, (metric.focus - 0.55) * 2.2) }}
              >
                {String(idx + 1).padStart(2, '0')}
              </span>
            </button>
          );
        })}
      </div>

      <div className="tablet-carousel-hint">
        // SWIPE_TO_BROWSE • TAP_TO_INSPECT
      </div>
    </div>
  );
};
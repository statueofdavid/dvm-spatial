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
  const [activeIndex, setActiveIndex] = useState(0);
  const isPointerDownRef = useRef(false);
  const startXRef = useRef(0);
  const startScrollLeftRef = useRef(0);
  const dragDistRef = useRef(0);

  const handleScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    // Determine which card is closest to the leading hero slot
    const cards = Array.from(track.querySelectorAll<HTMLElement>('.m3-carousel-item'));
    const trackLeft = track.getBoundingClientRect().left + 16;

    let closestIdx = 0;
    let closestDist = Infinity;

    cards.forEach((card, idx) => {
      const dist = Math.abs(card.getBoundingClientRect().left - trackLeft);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });

    setActiveIndex(closestIdx);
  }, []);

  useEffect(() => {
    handleScroll();
  }, [images.length, handleScroll]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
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
        onScroll={handleScroll}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {images.map((img, idx) => {
          const distance = Math.abs(idx - activeIndex);
          // M3 Hero -> Medium -> Small peek sizing
          const sizeClass =
            distance === 0 ? 'is-hero' : distance === 1 ? 'is-medium' : 'is-small';

          return (
            <button
              key={idx}
              type="button"
              className={`m3-carousel-item ${sizeClass}`}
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
              />
              {distance === 0 && (
                <span className="m3-carousel-badge">
                  {String(idx + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="tablet-carousel-hint">
        Horizontal Swipe to Explore • Tap to Inspect
      </div>
    </div>
  );
};
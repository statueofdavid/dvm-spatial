import React, { useRef, useState, useEffect, useCallback } from 'react';
import { StoryImage } from '../../../data/StorySteps';

interface TabletCarouselProps {
  images: StoryImage[];
  paused: boolean;
  onSelectPhoto: (src: string, index: number) => void;
}

const GAP = 10;
const HERO_WIDTH = 240;
const MEDIUM_WIDTH = 132;
const SMALL_WIDTH = 56;
const VISIBLE_SLOTS = 7;

function wrapIndex(index: number, count: number): number {
  return ((index % count) + count) % count;
}

export const TabletCarousel: React.FC<TabletCarouselProps> = ({
  images,
  paused,
  onSelectPhoto,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [heroIndex, setHeroIndex] = useState(0);

  // Continuous virtual index (e.g., 2.35 means 35% past photo #2)
  const posRef = useRef(0);
  const velRef = useRef(0);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const startPosRef = useRef(0);
  const moveDistRef = useRef(0);
  const lastXRef = useRef(0);
  const lastTimeRef = useRef(0);

  const count = images.length;

  const renderSlots = useCallback(() => {
    if (count === 0) return;

    const currentPos = posRef.current;
    const baseIndex = Math.floor(currentPos);
    const frac = currentPos - baseIndex; // 0.0 -> 1.0 transition between cards

    // Helper for M3 width interpolation based on distance from slot 0 (Hero)
    const getSlotWidth = (slotOffset: number): number => {
      // slotOffset is continuous position relative to Hero (0 = Hero, 1 = Medium, 2+ = Small)
      const d = Math.abs(slotOffset);
      if (d <= 1) {
        // Smooth ease between Hero (240px) and Medium (132px)
        const t = d * d * (3 - 2 * d);
        return HERO_WIDTH + (MEDIUM_WIDTH - HERO_WIDTH) * t;
      }
      if (d <= 2) {
        // Smooth ease between Medium (132px) and Small (56px)
        const d2 = d - 1;
        const t = d2 * d2 * (3 - 2 * d2);
        return MEDIUM_WIDTH + (SMALL_WIDTH - MEDIUM_WIDTH) * t;
      }
      return SMALL_WIDTH;
    };

    // Compute widths for visible window [-1 .. VISIBLE_SLOTS - 2]
    const widths: number[] = [];
    for (let i = 0; i < VISIBLE_SLOTS; i++) {
      const continuousOffset = i - 1 - frac;
      widths.push(getSlotWidth(continuousOffset));
    }

    // Anchor slot 1 (current Hero) at x = 0; slot 0 slides off to the left seamlessly
    const slot0Total = widths[0] + GAP;
    let cursorX = -frac * slot0Total;

    for (let i = 0; i < VISIBLE_SLOTS; i++) {
      const el = slotRefs.current[i];
      const w = widths[i];

      if (el) {
        const continuousOffset = i - 1 - frac;
        const focus = Math.max(0, 1 - Math.abs(continuousOffset) / 1.8);

        el.style.width = `${w.toFixed(1)}px`;
        el.style.transform = `translate3d(${cursorX.toFixed(1)}px, 0, 0)`;
        el.style.opacity = continuousOffset < -0.85 ? `${Math.max(0, 1 + (continuousOffset + 0.85) * 6)}` : '1';
        el.dataset.hero = Math.abs(continuousOffset) < 0.35 ? 'true' : 'false';

        const imgEl = el.firstElementChild as HTMLElement | null;
        if (imgEl) {
          const parallaxX = Math.max(-18, Math.min(18, continuousOffset * -10));
          imgEl.style.transform = `translate3d(${parallaxX.toFixed(1)}px, 0, 0) scale(1.16)`;
          imgEl.style.filter =
            focus > 0.75
              ? 'grayscale(0%) brightness(1.06)'
              : `grayscale(${Math.round((1 - focus) * 90)}%) brightness(${(0.75 + focus * 0.3).toFixed(2)})`;
        }
      }

      cursorX += w + GAP;
    }

    const nearest = wrapIndex(Math.round(currentPos), count);
    setHeroIndex((prev) => (prev !== nearest ? nearest : prev));
  }, [count]);

  useEffect(() => {
    if (count === 0 || paused) return;

    let rafId: number;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!draggingRef.current) {
        if (Math.abs(velRef.current) > 0.02) {
          posRef.current += velRef.current * dt;
          velRef.current *= Math.pow(0.025, dt); // Smooth momentum decay
        } else {
          velRef.current = 0;
          // Gentle spring snap to nearest integer photo index
          const target = Math.round(posRef.current);
          const diff = target - posRef.current;
          if (Math.abs(diff) > 0.001) {
            posRef.current += diff * Math.min(1, dt * 14);
          } else {
            posRef.current = target;
          }
        }
      }

      renderSlots();
      rafId = requestAnimationFrame(tick);
    };

    renderSlots();
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [count, paused, renderSlots]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    startPosRef.current = posRef.current;
    moveDistRef.current = 0;
    velRef.current = 0;
    lastXRef.current = e.clientX;
    lastTimeRef.current = performance.now();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;

    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;
    moveDistRef.current = Math.hypot(dx, dy);

    // Only scrub horizontally when horizontal drag dominates vertical swipe
    if (Math.abs(dx) >= Math.abs(dy)) {
      const now = performance.now();
      const dt = Math.max(0.008, (now - lastTimeRef.current) / 1000);
      const stepPx = HERO_WIDTH * 0.75;

      posRef.current = startPosRef.current - dx / stepPx;
      velRef.current = -((e.clientX - lastXRef.current) / stepPx) / dt;

      lastXRef.current = e.clientX;
      lastTimeRef.current = now;
    }
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  if (count === 0) return null;

  const baseIndex = Math.floor(posRef.current);

  return (
    <div className="m3-carousel-wrapper">
      <div
        ref={stageRef}
        className="m3-carousel-stage"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {Array.from({ length: VISIBLE_SLOTS }).map((_, slotIdx) => {
          const imgIdx = wrapIndex(baseIndex + slotIdx - 1, count);
          const img = images[imgIdx];
          const isHero = imgIdx === heroIndex && slotIdx === 1;

          return (
            <button
              key={slotIdx}
              ref={(el) => {
                slotRefs.current[slotIdx] = el;
              }}
              type="button"
              className="m3-carousel-item"
              onClick={() => {
                if (moveDistRef.current <= 8) {
                  onSelectPhoto(img.src, imgIdx);
                }
              }}
              aria-label={`Inspect photo ${imgIdx + 1}`}
            >
              <img
                src={img.src}
                alt={`Gallery artifact ${imgIdx + 1}`}
                className="m3-carousel-img"
                draggable={false}
              />
              {isHero && (
                <span className="m3-carousel-badge">
                  {String(imgIdx + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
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
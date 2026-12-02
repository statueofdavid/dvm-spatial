// src/components/AboutMe/TimelineManager.tsx
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { storySteps } from '../../data/StorySteps';
import { useViewportTier } from '../../hooks/useViewportTier';
import SceneDirector from './SceneDirector';
import ScrollGuide from './ScrollGuide';

interface TimelineManagerProps {
  lightMode: boolean;
  onNavigate: (id: string) => void;
  onExit?: () => void;
}

const SHORT_PATH_INDICES = [0, 1, 8];
const SHORT_PATH_STEPS = SHORT_PATH_INDICES.map((i) => storySteps[i]);

export const TimelineManager: React.FC<TimelineManagerProps> = ({ lightMode, onNavigate, onExit }) => {
  const [scrollProgress, setScrollProgress] = useState(0);
  const ticking = useRef(false);
  const viewportTier = useViewportTier();

  // Touch vector & momentum-lock refs
  const touchStartY = useRef<number | null>(null);
  const touchStartX = useRef<number | null>(null);
  const sceneLockUntilRef = useRef<number>(0);

  const scrollTrackHeights = useMemo(() => {
    if (viewportTier === 'mobile') return [800, 1600, 1000];
    if (viewportTier === 'tablet') return [1000, 2200, 1200];
    return [1200, 2000, 1400];
  }, [viewportTier]);

  const boundaries = useMemo(() => {
    return scrollTrackHeights.reduce((acc, h, i) => {
      acc.push((acc[i - 1] || 0) + h);
      return acc;
    }, [] as number[]);
  }, [scrollTrackHeights]);

  const totalVirtualHeight = boundaries[boundaries.length - 1];

  useEffect(() => {
    const portalArea = document.querySelector('.portal-scroll-area') as HTMLElement | null;
    if (!portalArea) return;

    const handleScroll = () => {
      // Prevent native touch momentum from overshooting past a newly landed scene
      if (performance.now() < sceneLockUntilRef.current) return;

      if (!ticking.current) {
        window.requestAnimationFrame(() => {
          setScrollProgress(portalArea.scrollTop);
          ticking.current = false;
        });
        ticking.current = true;
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      touchStartY.current = e.touches[0].clientY;
      touchStartX.current = e.touches[0].clientX;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (touchStartY.current === null || touchStartX.current === null) return;

      const deltaY = touchStartY.current - e.changedTouches[0].clientY;
      const deltaX = touchStartX.current - e.changedTouches[0].clientX;

      touchStartY.current = null;
      touchStartX.current = null;

      // Ignore horizontal carousel swipes or minor taps
      if (Math.abs(deltaY) < 55 || Math.abs(deltaY) < Math.abs(deltaX) * 1.2) return;

      const now = performance.now();
      if (now < sceneLockUntilRef.current) return;

      const currentScroll = portalArea.scrollTop;
      let currentIndex = boundaries.findIndex((b) => currentScroll < b);
      if (currentIndex === -1) currentIndex = SHORT_PATH_STEPS.length - 1;

      if (deltaY < 0) {
        // SWIPE DOWN -> PREVIOUS SCENE
        e.preventDefault();
        sceneLockUntilRef.current = now + 500;

        if (currentScroll <= 20) {
          if (onExit) onExit();
          else onNavigate('');
        } else {
          const targetIndex = Math.max(0, currentIndex - 1);
          const targetStart = targetIndex === 0 ? 0 : boundaries[targetIndex - 1];
          const settleOffset =
            SHORT_PATH_STEPS[targetIndex].scene === 'GALLERY'
              ? scrollTrackHeights[targetIndex] * 0.35
              : 0;
          const destination = targetStart + settleOffset;

          portalArea.scrollTo({ top: destination, behavior: 'auto' });
          setScrollProgress(destination);
        }
      } else if (deltaY > 0) {
        // SWIPE UP -> NEXT SCENE
        if (currentIndex < SHORT_PATH_STEPS.length - 1) {
          e.preventDefault();
          sceneLockUntilRef.current = now + 500;

          const nextIndex = currentIndex + 1;
          const sceneStart = boundaries[currentIndex];
          // Park cleanly at 35% into Gallery so it doesn't bloom-and-collapse
          const settleOffset =
            SHORT_PATH_STEPS[nextIndex].scene === 'GALLERY'
              ? scrollTrackHeights[nextIndex] * 0.35
              : 0;
          const destination = sceneStart + settleOffset;

          portalArea.scrollTo({ top: destination, behavior: 'auto' });
          setScrollProgress(destination);
        }
      }
    };

    portalArea.addEventListener('scroll', handleScroll, { passive: true });
    portalArea.addEventListener('touchstart', handleTouchStart, { passive: true });
    portalArea.addEventListener('touchend', handleTouchEnd, { passive: false });

    return () => {
      portalArea.removeEventListener('scroll', handleScroll);
      portalArea.removeEventListener('touchstart', handleTouchStart);
      portalArea.removeEventListener('touchend', handleTouchEnd);
    };
  }, [boundaries, scrollTrackHeights, onExit, onNavigate]);

  const timelineState = useMemo(() => {
    let localIndex = boundaries.findIndex((b) => scrollProgress < b);
    if (localIndex === -1) localIndex = SHORT_PATH_STEPS.length - 1;

    const start = localIndex === 0 ? 0 : boundaries[localIndex - 1];
    const currentHeight = scrollTrackHeights[localIndex];
    const progress = Math.max(0, Math.min(1, (scrollProgress - start) / currentHeight));

    const OVERLAP = 0.80;
    const isInOverlap = progress > OVERLAP;
    const nextStep =
      isInOverlap && localIndex < SHORT_PATH_STEPS.length - 1
        ? SHORT_PATH_STEPS[localIndex + 1]
        : null;
    const transitionProgress = nextStep ? (progress - OVERLAP) / (1 - OVERLAP) : 0;

    return {
      currentStep: SHORT_PATH_STEPS[localIndex],
      nextStep,
      progress,
      transitionProgress,
      isFinal: SHORT_PATH_STEPS[localIndex]?.scene === 'FUTURE',
    };
  }, [scrollProgress, boundaries, scrollTrackHeights]);

  return (
    <div className="timeline-parallax-container">
      <div
        aria-live="polite"
        className="sr-only"
        style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}
      >
        {timelineState.currentStep ? `Story step: ${timelineState.currentStep.text}` : ''}
      </div>

      <SceneDirector
        lightMode={lightMode}
        currentStep={timelineState.currentStep}
        progress={timelineState.progress}
        nextStep={timelineState.nextStep}
        transitionProgress={timelineState.transitionProgress}
        onNavigate={onNavigate}
      />

      <ScrollGuide
        lightMode={lightMode}
        scrollProgress={scrollProgress}
        isFinal={timelineState.isFinal}
      />

      <div style={{ height: `calc(${totalVirtualHeight}px + 100vh)`, pointerEvents: 'none' }} />
    </div>
  );
};

export default TimelineManager;
import React, { useState } from 'react';
import { StoryImage } from '../../../data/StorySteps';

interface DesktopScatterCloudProps {
  images: StoryImage[];
  progress: number;
  isExiting: boolean;
  exitFactor: number;
  onSelectPhoto: (src: string, index: number) => void;
}

export const DesktopScatterCloud: React.FC<DesktopScatterCloudProps> = ({
  images,
  progress,
  isExiting,
  exitFactor,
  onSelectPhoto,
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  return (
    <div className="visual-slot">
      <div className="image-cloud-container">
        {images.map((img, idx) => {
          const bloomProgress = Math.min(1.5, progress * 3);
          const singularityForce = isExiting ? Math.pow(1 - exitFactor, 3) : 1;
          const exitScale = isExiting ? 1 - exitFactor : 1;
          const centeringShiftX = isExiting ? exitFactor * 25.5 : 0;
          const angle = (idx / (images.length || 1)) * Math.PI * 2;
          const radius = 260 * bloomProgress * singularityForce;
          const scatterX = Math.cos(angle) * radius;
          const scatterY = Math.sin(angle) * (radius * 0.4);
          const isHovered = hoverIndex === idx;

          return (
            <div
              key={idx}
              className={`cloud-wrapper ${isHovered ? 'active-layer' : ''}`}
              onMouseEnter={() => setHoverIndex(idx)}
              onMouseLeave={() => setHoverIndex(null)}
              onClick={() => onSelectPhoto(img.src, idx)}
              style={{
                transform: `translate(-50%, -50%) translate(${scatterX}px, ${scatterY}px)
                            translateX(${centeringShiftX}vw) rotate(${((idx * 45) % 60) - 30}deg)
                            scale(${exitScale * (isHovered ? 1.1 : 1)})`,
                opacity: exitScale,
                zIndex: isHovered ? 5000 : idx,
                transition: isExiting
                  ? 'none'
                  : 'transform 0.5s cubic-bezier(0.23, 1, 0.32, 1), z-index 0s',
              }}
            >
              <img
                src={img.src}
                className="cloud-item"
                alt={`Gallery artifact ${idx + 1}`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
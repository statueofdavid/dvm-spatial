import React, { useEffect } from 'react';

export interface SelectedPhoto {
  src: string;
  index: number;
  total: number;
}

interface PhotoLightboxProps {
  photo: SelectedPhoto | null;
  onClose: () => void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({ photo, onClose }) => {
  useEffect(() => {
    if (!photo) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [photo, onClose]);

  if (!photo) return null;

  return (
    <div
      className="gallery-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`Gallery artifact ${photo.index + 1}`}
      onClick={onClose}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="gallery-lightbox-frame" onClick={(e) => e.stopPropagation()}>
        <img
          src={photo.src}
          alt={`Gallery artifact ${photo.index + 1}`}
          className="gallery-lightbox-img"
        />
        <span className="gallery-lightbox-meta">
          // ARTIFACT_{String(photo.index + 1).padStart(2, '0')} OF{' '}
          {String(photo.total).padStart(2, '0')}
        </span>
      </div>

      <button
        type="button"
        className="gallery-close-btn"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      >
        CLOSE
      </button>
    </div>
  );
};
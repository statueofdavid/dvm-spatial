import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Piece, Difficulty, FaceHoverState } from './GameTypes';
import { FaceMaterial } from './FaceMaterial';

interface BlankCubeProps {
  facePieces: Record<number, Piece[]>;
  difficulty: Difficulty;
  lightMode?: boolean;
  hoverState: FaceHoverState | null;
  onFaceClick?: (faceId: number) => void;
}

export const BlankCube: React.FC<BlankCubeProps> = ({
  facePieces,
  difficulty,
  lightMode = false,
  hoverState,
  onFaceClick,
}) => {
  const CUBE_SIZE = 3;
  const HALF = CUBE_SIZE / 2;

  const faces = [
    { id: 0, pos: [0, 0, HALF], rot: [0, 0, 0] },
    { id: 1, pos: [0, 0, -HALF], rot: [0, Math.PI, 0] },
    { id: 2, pos: [-HALF, 0, 0], rot: [0, -Math.PI / 2, 0] },
    { id: 3, pos: [HALF, 0, 0], rot: [0, Math.PI / 2, 0] },
    { id: 4, pos: [0, HALF, 0], rot: [-Math.PI / 2, 0, 0] },
    { id: 5, pos: [0, -HALF, 0], rot: [Math.PI / 2, 0, 0] },
  ];

  const edgeGeom = useMemo(
    () => new THREE.EdgesGeometry(new THREE.PlaneGeometry(CUBE_SIZE, CUBE_SIZE)),
    []
  );

  const showGuidedBorders = difficulty === 'easy' || difficulty === 'medium';

  return (
    <group>
      {faces.map((face) => {
        const placedPieces = facePieces[face.id] || [];
        const isLocked = placedPieces.length > 0;
        const isCompleted = placedPieces.length === 9;
        const activeHover =
          showGuidedBorders && hoverState?.faceId === face.id ? hoverState.status : null;

        // Sleek architectural hairline borders instead of harsh neon wireframe
        const edgeColor =
          activeHover === 'valid'
            ? '#00b8d9'
            : activeHover === 'invalid'
            ? '#ef4444'
            : isLocked
            ? '#ff810a'
            : lightMode
            ? '#94a3b8'
            : '#334155';

        return (
          <mesh
            key={face.id}
            position={new THREE.Vector3(...face.pos)}
            rotation={new THREE.Euler(...face.rot)}
            userData={{ faceId: face.id }}
            onClick={(e) => {
              e.stopPropagation();
              onFaceClick?.(face.id);
            }}
          >
            <planeGeometry args={[CUBE_SIZE, CUBE_SIZE]} />
            <FaceMaterial
              faceId={face.id}
              isLocked={isLocked}
              placedPieces={placedPieces}
              difficulty={difficulty}
              lightMode={lightMode}
              hoverStatus={activeHover}
            />
            {!isCompleted && (
              <lineSegments geometry={edgeGeom}>
                <lineBasicMaterial
                  color={edgeColor}
                  transparent
                  opacity={activeHover || isLocked ? 0.9 : 0.55}
                />
              </lineSegments>
            )}
          </mesh>
        );
      })}
    </group>
  );
};
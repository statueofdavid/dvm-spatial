import React, { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Piece } from './GameTypes';

interface DropControllerProps {
  dragPos: { x: number; y: number } | null;
  dropEvent: { x: number; y: number; piece: Piece } | null;
  onHoverFace: (faceId: number | null) => void;
  onDrop: (faceId: number, piece: Piece) => void;
  clearDropEvent: () => void;
}

export const DropController: React.FC<DropControllerProps> = ({
  dragPos,
  dropEvent,
  onHoverFace,
  onDrop,
  clearDropEvent,
}) => {
  const { camera, scene } = useThree();
  const lastProcessedRef = useRef<any>(null);
  const lastHoveredFaceRef = useRef<number | null>(null);

  const raycastFace = (clientX: number, clientY: number): number | null => {
    const pointer = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);

    const intersects = raycaster.intersectObjects(scene.children, true);

    const validHit = intersects.find((i) => {
      if (i.object.userData?.faceId === undefined) return false;
      if (!i.face) return true;

      const normal = i.face.normal.clone();
      normal.transformDirection(i.object.matrixWorld);

      const rayDir = i.point.clone().sub(camera.position).normalize();
      return normal.dot(rayDir) < 0;
    });

    return validHit ? (validHit.object.userData.faceId as number) : null;
  };

  // Continuous hover detection while dragging a piece
  useEffect(() => {
    if (!dragPos) {
      if (lastHoveredFaceRef.current !== null) {
        lastHoveredFaceRef.current = null;
        onHoverFace(null);
      }
      return;
    }

    const hitFaceId = raycastFace(dragPos.x, dragPos.y);
    if (hitFaceId !== lastHoveredFaceRef.current) {
      lastHoveredFaceRef.current = hitFaceId;
      onHoverFace(hitFaceId);
    }
  });

  // Drop resolution
  useEffect(() => {
    if (dropEvent && dropEvent !== lastProcessedRef.current) {
      lastProcessedRef.current = dropEvent;

      const hitFaceId = raycastFace(dropEvent.x, dropEvent.y);
      if (hitFaceId !== null) {
        onDrop(hitFaceId, dropEvent.piece);
      }

      lastHoveredFaceRef.current = null;
      onHoverFace(null);
      clearDropEvent();
    }
  }, [dropEvent, camera, scene, onDrop, onHoverFace, clearDropEvent]);

  return null;
};
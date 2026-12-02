export interface Piece {
  imgIdx: number;
  pieceIdx: number;
  src: string;
}

export type Difficulty = 'easy' | 'medium' | 'hard';
export type PieceShape = 'all' | 'corner' | 'edge' | 'center';

export type FaceHoverStatus = 'valid' | 'invalid' | null;

export interface FaceHoverState {
  faceId: number;
  status: FaceHoverStatus;
}

export interface CubeGameProps {
  onClose: () => void;
  images: { src: string; caption?: string }[];
  onNextStep?: () => void;
  lightMode?: boolean;
}
export type Color = 'black' | 'white';
export type PointState = Color | 'empty';

export interface StoneMove {
  type: 'stone';
  color: Color;
  x: number; // 0-indexed column, left = 0
  y: number; // 0-indexed row, top = 0
}

export interface PassMove {
  type: 'pass';
  color: Color;
}

export type MoveData = StoneMove | PassMove;

export interface Annotation {
  type: 'circle' | 'square' | 'triangle' | 'cross' | 'label';
  x: number;
  y: number;
  label?: string;
}

export interface GameNode {
  id: string;
  move?: MoveData;
  setupStones?: Array<{ x: number; y: number; color: PointState }>;
  comment?: string;
  annotations?: Annotation[];
  /** Raw SGF properties for round-trip fidelity */
  properties: Map<string, string[]>;
  children: GameNode[];
  parent: GameNode | null;
  /** Number of stone moves played to reach this node (not counting setup) */
  moveNumber: number;
  /** Marks the root node of a commentary demo variation branch (SGF: KFD[1]) */
  isDemoVariation?: boolean;
}

export interface GameMetadata {
  boardSize: number;
  komi: number;
  playerBlack?: string;
  rankBlack?: string;
  playerWhite?: string;
  rankWhite?: string;
  date?: string;
  event?: string;
  result?: string;
}

export interface GameTree {
  root: GameNode;
  metadata: GameMetadata;
}

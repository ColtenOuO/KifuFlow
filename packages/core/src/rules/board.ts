import type { Color, PointState, MoveData, GameNode } from '../game-tree/types';

export interface BoardState {
  grid: PointState[][];
  captures: { black: number; white: number };
  /** Ko point: the one empty point that cannot be played due to ko rule */
  ko: { x: number; y: number } | null;
  nextTurn: Color;
  moveNumber: number;
}

export function createEmptyBoard(size: number): BoardState {
  return {
    grid: Array.from({ length: size }, () => Array<PointState>(size).fill('empty')),
    captures: { black: 0, white: 0 },
    ko: null,
    nextTurn: 'black',
    moveNumber: 0,
  };
}

function findGroup(grid: PointState[][], x: number, y: number): Array<{ x: number; y: number }> {
  const size = grid.length;
  const color = grid[y][x];
  const visited = new Set<number>();
  const group: Array<{ x: number; y: number }> = [];

  const dfs = (cx: number, cy: number) => {
    if (cx < 0 || cx >= size || cy < 0 || cy >= size) return;
    const key = cy * size + cx;
    if (visited.has(key)) return;
    if (grid[cy][cx] !== color) return;
    visited.add(key);
    group.push({ x: cx, y: cy });
    dfs(cx + 1, cy);
    dfs(cx - 1, cy);
    dfs(cx, cy + 1);
    dfs(cx, cy - 1);
  };

  dfs(x, y);
  return group;
}

function countLiberties(grid: PointState[][], group: Array<{ x: number; y: number }>): number {
  const size = grid.length;
  const seen = new Set<number>();

  for (const { x, y } of group) {
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
      if (grid[ny][nx] !== 'empty') continue;
      seen.add(ny * size + nx);
    }
  }
  return seen.size;
}

export function applyMove(state: BoardState, move: MoveData): BoardState | null {
  if (move.type === 'pass') {
    return { ...state, ko: null, nextTurn: move.color === 'black' ? 'white' : 'black', moveNumber: state.moveNumber + 1 };
  }

  const { x, y, color } = move;
  const size = state.grid.length;

  if (x < 0 || x >= size || y < 0 || y >= size) return null;
  if (state.grid[y][x] !== 'empty') return null;
  if (state.ko && state.ko.x === x && state.ko.y === y) return null;

  const grid = state.grid.map(row => [...row]) as PointState[][];
  grid[y][x] = color;

  const opponent: Color = color === 'black' ? 'white' : 'black';
  let captureCount = 0;
  const capturedPositions: Array<{ x: number; y: number }> = [];

  for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
    if (grid[ny][nx] !== opponent) continue;

    const group = findGroup(grid, nx, ny);
    if (countLiberties(grid, group) === 0) {
      for (const pos of group) {
        grid[pos.y][pos.x] = 'empty';
        capturedPositions.push(pos);
        captureCount++;
      }
    }
  }

  // Suicide check
  const placedGroup = findGroup(grid, x, y);
  if (countLiberties(grid, placedGroup) === 0) return null;

  // Ko: exactly one stone captured and placed group is a single stone → ko point
  let ko: { x: number; y: number } | null = null;
  if (captureCount === 1 && placedGroup.length === 1) {
    ko = capturedPositions[0];
  }

  return {
    grid,
    captures: {
      black: state.captures.black + (color === 'black' ? captureCount : 0),
      white: state.captures.white + (color === 'white' ? captureCount : 0),
    },
    ko,
    nextTurn: opponent,
    moveNumber: state.moveNumber + 1,
  };
}

export function applySetupStones(
  state: BoardState,
  stones: Array<{ x: number; y: number; color: PointState }>,
): BoardState {
  const grid = state.grid.map(row => [...row]) as PointState[][];
  for (const { x, y, color } of stones) grid[y][x] = color;
  return { ...state, grid };
}

/** Replay from root to targetNode and return the resulting BoardState. */
export function computeBoardState(targetNode: GameNode, boardSize: number): BoardState {
  const path: GameNode[] = [];
  let cur: GameNode | null = targetNode;
  while (cur !== null) {
    path.unshift(cur);
    cur = cur.parent;
  }

  let state = createEmptyBoard(boardSize);
  for (const node of path) {
    if (node.setupStones && node.setupStones.length > 0) {
      state = applySetupStones(state, node.setupStones);
    }
    if (node.move) {
      const next = applyMove(state, node.move);
      if (next) state = next;
    }
  }
  return state;
}

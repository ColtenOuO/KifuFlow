import { useRef, useEffect, useCallback } from 'react';
import type { BoardState, Annotation } from '@kifuflow/core';

export interface BranchMove {
  x: number;
  y: number;
  color: 'black' | 'white';
  /** true = this is the root of a demo variation */
  isDemo: boolean;
  /** 0 = first child (main continuation), 1+ = additional variations */
  index: number;
}

export interface NumberedMove {
  x: number;
  y: number;
  num: number;
}

interface BoardProps {
  size: number;
  state: BoardState;
  lastMove?: { x: number; y: number } | null;
  annotations?: Annotation[];
  branchMoves?: BranchMove[];
  numberedMoves?: NumberedMove[];
  onPlace?: (x: number, y: number) => void;
  editable?: boolean;
}

const BOARD_COLOR = '#DCB483';
const LINE_COLOR  = '#2a1a00';
const COORD_LETTERS = 'ABCDEFGHJKLMNOPQRST';

// Colour of the dot drawn at the centre of each ghost branch stone
const BRANCH_DOT_COLOR: Record<'main' | 'variation' | 'demo', string> = {
  main:      '#fbbf24', // amber  — first/main continuation
  variation: '#a78bfa', // violet — alternative variation
  demo:      '#22d3ee', // cyan   — demo variation
};

function getStarPoints(size: number): Array<[number, number]> {
  if (size === 19) return [[3,3],[9,3],[15,3],[3,9],[9,9],[15,9],[3,15],[9,15],[15,15]];
  if (size === 13) return [[3,3],[9,3],[6,6],[3,9],[9,9]];
  if (size === 9)  return [[2,2],[6,2],[4,4],[2,6],[6,6]];
  return [];
}

interface DrawParams {
  size: number;
  state: BoardState;
  hover: { x: number; y: number } | null;
  lastMove: { x: number; y: number } | null | undefined;
  annotations: Annotation[] | undefined;
  branchMoves: BranchMove[] | undefined;
  numberedMoves: NumberedMove[] | undefined;
  editable: boolean;
}

function drawBoard(canvas: HTMLCanvasElement, p: DrawParams) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const W   = canvas.width / dpr;
  const { size, state, hover, lastMove, annotations, branchMoves, numberedMoves, editable } = p;

  const PADDING = W * 0.065;
  const gridW   = W - PADDING * 2;
  const cell    = gridW / (size - 1);
  const stoneR  = cell * 0.47;

  ctx.save();
  ctx.scale(dpr, dpr);

  // ── Background ──
  ctx.fillStyle = BOARD_COLOR;
  ctx.fillRect(0, 0, W, W);

  // ── Coordinate labels ──
  ctx.fillStyle = '#3d2800';
  ctx.font = `${Math.max(10, cell * 0.35)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < size; i++) {
    const px = PADDING + i * cell;
    ctx.fillText(COORD_LETTERS[i], px, PADDING * 0.45);
    ctx.fillText(COORD_LETTERS[i], px, W - PADDING * 0.45);
    ctx.fillText(String(size - i), PADDING * 0.45, px);
    ctx.fillText(String(size - i), W - PADDING * 0.45, px);
  }

  // ── Grid lines ──
  ctx.strokeStyle = LINE_COLOR;
  ctx.lineWidth = 0.8;
  for (let i = 0; i < size; i++) {
    const v = PADDING + i * cell;
    ctx.beginPath(); ctx.moveTo(v, PADDING); ctx.lineTo(v, PADDING + gridW); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(PADDING, v); ctx.lineTo(PADDING + gridW, v); ctx.stroke();
  }

  // ── Star points ──
  ctx.fillStyle = LINE_COLOR;
  for (const [sx, sy] of getStarPoints(size)) {
    ctx.beginPath();
    ctx.arc(PADDING + sx * cell, PADDING + sy * cell, Math.max(2.5, cell * 0.12), 0, Math.PI * 2);
    ctx.fill();
  }

  // ── Stones ──
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const stone = state.grid[y][x];
      if (stone === 'empty') continue;
      drawStone(ctx, PADDING + x * cell, PADDING + y * cell, stoneR, stone === 'black');
    }
  }

  // ── Last move indicator (suppressed when demo numbers cover that position) ──
  const lastMoveHasNumber = numberedMoves?.some(nm => nm.x === lastMove?.x && nm.y === lastMove?.y);
  if (lastMove && !lastMoveHasNumber) {
    const cx = PADDING + lastMove.x * cell;
    const cy = PADDING + lastMove.y * cell;
    const isBlack = state.grid[lastMove.y]?.[lastMove.x] === 'black';
    ctx.strokeStyle = isBlack ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, stoneR * 0.4, 0, Math.PI * 2); ctx.stroke();
  }

  // ── Annotations ──
  if (annotations) {
    for (const ann of annotations) {
      const cx = PADDING + ann.x * cell;
      const cy = PADDING + ann.y * cell;
      const stone = state.grid[ann.y]?.[ann.x];
      const hasStone = stone !== 'empty';
      const isBlack  = stone === 'black';
      ctx.strokeStyle = hasStone ? (isBlack ? '#fff' : '#000') : '#d00';
      ctx.fillStyle   = ctx.strokeStyle;
      ctx.lineWidth   = 1.5;
      const r = stoneR * 0.5;
      if (ann.type === 'circle') {
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      } else if (ann.type === 'square') {
        ctx.strokeRect(cx - r, cy - r, r * 2, r * 2);
      } else if (ann.type === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r * 0.87, cy + r * 0.5);
        ctx.lineTo(cx - r * 0.87, cy + r * 0.5);
        ctx.closePath(); ctx.stroke();
      } else if (ann.type === 'cross') {
        ctx.beginPath();
        ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
        ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
        ctx.stroke();
      } else if (ann.type === 'label' && ann.label) {
        if (!hasStone) { ctx.fillStyle = BOARD_COLOR; ctx.fillRect(cx - r, cy - r, r * 2, r * 2); }
        ctx.fillStyle = hasStone ? (isBlack ? '#fff' : '#000') : '#000';
        ctx.font = `bold ${r * 1.2}px monospace`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ann.label, cx, cy);
      }
    }
  }

  // ── Demo move numbers ──
  if (numberedMoves) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const nm of numberedMoves) {
      const stone = state.grid[nm.y]?.[nm.x];
      if (!stone || stone === 'empty') continue; // captured or not yet placed
      const cx = PADDING + nm.x * cell;
      const cy = PADDING + nm.y * cell;
      const isBlack = stone === 'black';
      const fontSize = nm.num >= 100 ? stoneR * 0.50 : nm.num >= 10 ? stoneR * 0.58 : stoneR * 0.68;
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.fillStyle = isBlack ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.82)';
      ctx.fillText(String(nm.num), cx, cy);
    }
    ctx.restore();
  }

  // ── Branch ghost stones ──
  // Show all possible next moves from the current position
  if (branchMoves) {
    for (const bm of branchMoves) {
      // Skip if the intersection is already occupied (shouldn't happen, but safety)
      if (state.grid[bm.y]?.[bm.x] !== 'empty') continue;
      // Skip if the user is hovering here — let hover take priority
      if (hover?.x === bm.x && hover?.y === bm.y) continue;

      const cx = PADDING + bm.x * cell;
      const cy = PADDING + bm.y * cell;

      // Semi-transparent stone body
      drawStone(ctx, cx, cy, stoneR, bm.color === 'black', 0.38);

      // Coloured accent dot in the centre
      const dotKey = bm.isDemo ? 'demo' : bm.index === 0 ? 'main' : 'variation';
      const dotColor = BRANCH_DOT_COLOR[dotKey];
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = dotColor;
      ctx.shadowColor = dotColor;
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, stoneR * 0.27, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ── Hover preview ──
  if (hover && editable && state.grid[hover.y]?.[hover.x] === 'empty') {
    drawStone(ctx, PADDING + hover.x * cell, PADDING + hover.y * cell, stoneR, state.nextTurn === 'black', 0.52);
  }

  ctx.restore();
}

function drawStone(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, r: number,
  isBlack: boolean, alpha = 1,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor    = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur     = r * 0.4;
  ctx.shadowOffsetX  = r * 0.15;
  ctx.shadowOffsetY  = r * 0.2;
  const g = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.05, cx, cy, r);
  if (isBlack) { g.addColorStop(0, '#555'); g.addColorStop(1, '#000'); }
  else         { g.addColorStop(0, '#fff'); g.addColorStop(0.7, '#e8e8e8'); g.addColorStop(1, '#bbb'); }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ── React component ───────────────────────────────────────────────────────

export function Board({ size, state, lastMove, annotations, branchMoves, numberedMoves, onPlace, editable = false }: BoardProps) {
  const canvasRef    = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Always-current params — never stale in ResizeObserver or RAF callbacks
  const paramsRef = useRef<DrawParams>({ size, state, hover: null, lastMove, annotations, branchMoves, numberedMoves, editable });
  paramsRef.current = { size, state, hover: paramsRef.current.hover, lastMove, annotations, branchMoves, numberedMoves, editable };

  const rafRef = useRef<number | null>(null);

  const scheduleDraw = useCallback(() => {
    if (rafRef.current !== null) return; // already queued
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const canvas = canvasRef.current;
      if (canvas) drawBoard(canvas, paramsRef.current);
    });
  }, []);

  // Resize observer — resizes canvas then re-draws with latest params
  useEffect(() => {
    const container = containerRef.current;
    const canvas    = canvasRef.current;
    if (!container || !canvas) return;

    const applySize = (w: number) => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width  = w * dpr;
      canvas.height = w * dpr;
      canvas.style.width  = `${w}px`;
      canvas.style.height = `${w}px`;
    };

    applySize(container.clientWidth);
    scheduleDraw();

    const obs = new ResizeObserver(([e]) => { applySize(e.contentRect.width); scheduleDraw(); });
    obs.observe(container);
    return () => obs.disconnect();
  }, [scheduleDraw]);

  // Re-draw whenever any prop changes
  useEffect(() => { scheduleDraw(); });

  const pixelToBoard = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const W = rect.width;
    const PADDING = W * 0.065;
    const cell = (W - PADDING * 2) / (size - 1);
    const x = Math.round((clientX - rect.left - PADDING) / cell);
    const y = Math.round((clientY - rect.top  - PADDING) / cell);
    if (x < 0 || x >= size || y < 0 || y >= size) return null;
    return { x, y };
  };

  return (
    <div ref={containerRef} className="w-full aspect-square select-none">
      <canvas
        ref={canvasRef}
        className={editable ? 'cursor-crosshair' : 'cursor-default'}
        onClick={(e) => {
          const pos = pixelToBoard(e.clientX, e.clientY);
          if (pos) onPlace?.(pos.x, pos.y);
        }}
        onMouseMove={(e) => {
          if (!editable) return;
          const pos  = pixelToBoard(e.clientX, e.clientY);
          const prev = paramsRef.current.hover;
          if (pos?.x === prev?.x && pos?.y === prev?.y) return;
          paramsRef.current = { ...paramsRef.current, hover: pos };
          scheduleDraw();
        }}
        onMouseLeave={() => {
          if (paramsRef.current.hover === null) return;
          paramsRef.current = { ...paramsRef.current, hover: null };
          scheduleDraw();
        }}
      />
    </div>
  );
}

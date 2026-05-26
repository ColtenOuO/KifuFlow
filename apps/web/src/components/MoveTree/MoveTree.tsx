import { useMemo, useRef, useEffect } from 'react';
import type { GameNode } from '@kifuflow/core';

const COORD = 'ABCDEFGHJKLMNOPQRST';

function moveLabel(node: GameNode, boardSize = 19): string {
  if (!node.move) return 'Root';
  if (node.move.type === 'pass') return `${node.moveNumber}. Pass`;
  return `${node.moveNumber}. ${COORD[node.move.x] ?? '?'}${boardSize - node.move.y}`;
}

type PathItem =
  | { kind: 'single'; node: GameNode }
  | { kind: 'branch'; siblings: GameNode[]; selectedId: string };

function buildPath(current: GameNode): PathItem[] {
  const path: GameNode[] = [];
  let n: GameNode | null = current;
  while (n?.parent) { path.unshift(n); n = n.parent; }
  return path.map(node => {
    const sibs = node.parent!.children;
    if (sibs.length > 1) return { kind: 'branch' as const, siblings: sibs, selectedId: node.id };
    return { kind: 'single' as const, node };
  });
}

function findNode(root: GameNode, id: string): GameNode | null {
  if (root.id === id) return root;
  for (const c of root.children) { const r = findNode(c, id); if (r) return r; }
  return null;
}

// ── Chip (branch selector) ────────────────────────────────────────────────

interface ChipProps {
  node: GameNode; isSelected: boolean; isActive: boolean; isDemo?: boolean;
  boardSize?: number; onSelect: (id: string) => void;
}

function Chip({ node, isSelected, isActive, isDemo, boardSize = 19, onSelect }: ChipProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (isActive) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [isActive]);

  const activeStyle = {
    background: '#f59e0b',
    color: '#000',
    border: '1px solid #f59e0b',
    fontWeight: 700,
    boxShadow: '0 0 10px rgba(245,158,11,0.55)',
  };
  const demoSelected = {
    background: 'rgba(6,182,212,0.22)',
    color: '#67e8f9',
    border: '1px solid rgba(6,182,212,0.5)',
  };
  const demoDefault = {
    background: 'rgba(6,182,212,0.08)',
    color: '#0e9db8',
    border: '1px solid rgba(6,182,212,0.18)',
  };
  const selected = {
    background: 'rgba(255,255,255,0.1)',
    color: '#cbd5e1',
    border: '1px solid rgba(255,255,255,0.22)',
  };
  const defaultStyle = {
    background: 'rgba(255,255,255,0.04)',
    color: '#8aaac8',
    border: '1px solid rgba(255,255,255,0.07)',
  };

  const style = isActive ? activeStyle
    : isDemo ? (isSelected ? demoSelected : demoDefault)
    : isSelected ? selected
    : defaultStyle;

  return (
    <button
      ref={ref}
      onClick={() => onSelect(node.id)}
      className="px-2 py-0.5 rounded-md text-xs font-mono transition-all duration-150 hover:brightness-125 active:scale-95"
      style={style}
    >
      {moveLabel(node, boardSize)}
      {node.isDemoVariation && <span className="ml-1 opacity-50 text-[9px]">示</span>}
      {node.comment && <span className="ml-0.5 text-[10px] opacity-50">💬</span>}
    </button>
  );
}

// ── Single row (main line) ────────────────────────────────────────────────

function Row({ node, isActive, boardSize = 19, onSelect }:
  { node: GameNode; isActive: boolean; boardSize?: number; onSelect: (id: string) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (isActive) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [isActive]);

  return (
    <button
      ref={ref}
      onClick={() => onSelect(node.id)}
      className={[
        'w-full text-left pl-5 pr-2.5 py-[3px] text-xs font-mono transition-all duration-100',
        'border-l-2 rounded-r-md',
        isActive
          ? 'border-amber-500 text-black font-bold animate-glow-amber-box'
          : 'border-transparent hover:border-amber-900/40 hover:bg-amber-950/20',
      ].join(' ')}
      style={isActive
        ? { background: '#f5a020', boxShadow: '0 0 12px rgba(245,160,30,0.45)', color: '#1a0e00' }
        : { color: '#b89858' }}
    >
      {moveLabel(node, boardSize)}
      {node.comment && <span className="ml-1.5 text-[10px] opacity-50">💬</span>}
      {node.isDemoVariation && <span className="ml-1 text-[9px]" style={{ color: '#0891b2' }}>示</span>}
    </button>
  );
}

// ── Branch group ──────────────────────────────────────────────────────────

function BranchGroup({ label, accent, children }: {
  label: string;
  accent: { bg: string; border: string; text: string };
  children: React.ReactNode;
}) {
  return (
    <div
      className="flex flex-col gap-1.5 py-2 px-2.5 mx-1 rounded-lg animate-fade-in-up"
      style={{ background: accent.bg, border: `1px solid ${accent.border}` }}
    >
      <span className="text-[9px] font-bold tracking-widest uppercase select-none" style={{ color: accent.text }}>
        {label}
      </span>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  );
}

// ── Main ─────────────────────────────────────────────────────────────────

interface MoveTreeProps {
  root: GameNode; currentId: string; boardSize?: number; onSelect: (id: string) => void;
}

export function MoveTree({ root, currentId, boardSize = 19, onSelect }: MoveTreeProps) {
  const current = useMemo(() => findNode(root, currentId) ?? root, [root, currentId]);
  const items   = useMemo(() => buildPath(current), [current]);

  if (root.children.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-2 select-none px-4">
        <span className="text-2xl opacity-20">⊕</span>
        <p className="text-center text-xs leading-relaxed" style={{ color: '#b89858' }}>
          在棋盤上落子<br />開始記譜
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col overflow-y-auto h-full py-2">
      {/* Connecting line container */}
      <div className="flex flex-col gap-px border-l ml-3" style={{ borderColor: 'rgba(210,165,80,0.12)' }}>
        {items.map((item, i) =>
          item.kind === 'single'
            ? (
              <Row
                key={item.node.id}
                node={item.node}
                isActive={item.node.id === currentId}
                boardSize={boardSize}
                onSelect={onSelect}
              />
            )
            : (
              <div key={`b-${i}`} className="py-1">
                <BranchGroup
                  label="分支"
                  accent={{
                    bg: 'rgba(120,80,20,0.12)',
                    border: 'rgba(180,120,40,0.2)',
                    text: '#aa8040',
                  }}
                >
                  {item.siblings.map(s => (
                    <Chip
                      key={s.id}
                      node={s}
                      isSelected={s.id === item.selectedId}
                      isActive={s.id === currentId}
                      isDemo={s.isDemoVariation}
                      boardSize={boardSize}
                      onSelect={onSelect}
                    />
                  ))}
                </BranchGroup>
              </div>
            )
        )}

        {/* Next move options */}
        {current.children.length > 0 && (
          <div className="py-1">
            <BranchGroup
              label="下一手"
              accent={{
                bg: 'rgba(245,160,30,0.07)',
                border: 'rgba(245,160,30,0.18)',
                text: '#aa8040',
              }}
            >
              {current.children.map(c => (
                <Chip
                  key={c.id}
                  node={c}
                  isSelected={false}
                  isActive={false}
                  isDemo={c.isDemoVariation}
                  boardSize={boardSize}
                  onSelect={onSelect}
                />
              ))}
            </BranchGroup>
            {current.children.length >= 1 && (
              <p className="text-[10px] px-3 mt-1.5 select-none" style={{ color: '#4a7aaa' }}>
                落子可新增第 {current.children.length + 1} 個後續
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

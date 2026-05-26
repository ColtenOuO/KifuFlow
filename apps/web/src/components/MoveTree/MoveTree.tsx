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

// ── Chip ─────────────────────────────────────────────────────────────────

interface ChipProps {
  node: GameNode; isSelected: boolean; isActive: boolean; isDemo?: boolean;
  boardSize?: number; onSelect: (id: string) => void;
}

function Chip({ node, isSelected, isActive, isDemo, boardSize = 19, onSelect }: ChipProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (isActive) ref.current?.scrollIntoView({ block:'nearest', behavior:'smooth' }); }, [isActive]);

  let bg: string, color: string, border: string, shadow = '';
  if (isActive) {
    bg = '#f59e0b'; color = '#000'; border = '#f59e0b'; shadow = '0 0 8px rgba(245,158,11,0.55)';
  } else if (isDemo) {
    bg = isSelected ? 'rgba(6,182,212,0.22)' : 'rgba(6,182,212,0.09)';
    color = isSelected ? '#67e8f9' : '#0e9db8';
    border = isSelected ? 'rgba(6,182,212,0.5)' : 'rgba(6,182,212,0.2)';
  } else if (isSelected) {
    bg = 'rgba(255,255,255,0.1)'; color = '#cbd5e1'; border = 'rgba(255,255,255,0.2)';
  } else {
    bg = 'rgba(255,255,255,0.04)'; color = '#4d6b8a'; border = 'rgba(255,255,255,0.08)';
  }

  return (
    <button ref={ref} onClick={() => onSelect(node.id)}
      className="px-2 py-0.5 rounded-md text-xs font-mono transition-all"
      style={{ background: bg, color, border: `1px solid ${border}`, boxShadow: shadow }}>
      {moveLabel(node, boardSize)}
      {node.isDemoVariation && <span className="ml-1 opacity-60 text-[9px]">示</span>}
      {node.comment && <span className="ml-0.5 text-[10px] opacity-50">💬</span>}
    </button>
  );
}

// ── Single row ────────────────────────────────────────────────────────────

function Row({ node, isActive, boardSize = 19, onSelect }:
  { node: GameNode; isActive: boolean; boardSize?: number; onSelect: (id: string) => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (isActive) ref.current?.scrollIntoView({ block:'nearest', behavior:'smooth' }); }, [isActive]);

  return (
    <button ref={ref} onClick={() => onSelect(node.id)}
      className="w-full text-left px-2.5 py-0.5 rounded-md text-xs font-mono transition-all"
      style={isActive
        ? { background:'#f59e0b', color:'#000', fontWeight:700, boxShadow:'0 0 8px rgba(245,158,11,0.4)' }
        : { color:'#4d7fa8' }
      }
      onMouseEnter={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.06)'; }}
      onMouseLeave={e => { if (!isActive) (e.currentTarget as HTMLElement).style.background = ''; }}>
      {moveLabel(node, boardSize)}
      {node.comment && <span className="ml-1.5 text-[10px] opacity-50">💬</span>}
      {node.isDemoVariation && <span className="ml-1 text-[9px]" style={{ color:'#0891b2' }}>示</span>}
    </button>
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
    return <p className="text-center py-8 text-xs select-none leading-relaxed" style={{ color:'#2d4a6a' }}>
      在棋盤上落子<br />開始記譜
    </p>;
  }

  return (
    <div className="flex flex-col gap-px overflow-y-auto h-full py-2 pr-0.5">
      {items.map((item, i) =>
        item.kind === 'single'
          ? <Row key={item.node.id} node={item.node} isActive={item.node.id === currentId} boardSize={boardSize} onSelect={onSelect} />
          : (
            <div key={`b-${i}`} className="flex flex-col gap-1 py-1.5 px-1">
              <Divider label="分支" />
              <div className="flex flex-wrap gap-1">
                {item.siblings.map(s => (
                  <Chip key={s.id} node={s} isSelected={s.id === item.selectedId} isActive={s.id === currentId}
                    isDemo={s.isDemoVariation} boardSize={boardSize} onSelect={onSelect} />
                ))}
              </div>
            </div>
          )
      )}

      {current.children.length > 0 && (
        <div className="flex flex-col gap-1 mt-1 py-1.5 px-1">
          <Divider label="下一手" />
          <div className="flex flex-wrap gap-1">
            {current.children.map(c => (
              <Chip key={c.id} node={c} isSelected={false} isActive={false}
                isDemo={c.isDemoVariation} boardSize={boardSize} onSelect={onSelect} />
            ))}
          </div>
          <p className="text-[10px] px-1 mt-0.5 select-none" style={{ color:'#2d4a6a' }}>
            在棋盤落子可新增第 {current.children.length + 1} 個後續
          </p>
        </div>
      )}
    </div>
  );
}

function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-1 select-none" style={{ fontSize:10, color:'#2d4a6a' }}>
      <span className="flex-1 border-t" style={{ borderColor:'rgba(255,255,255,0.07)' }} />
      <span>{label}</span>
      <span className="flex-1 border-t" style={{ borderColor:'rgba(255,255,255,0.07)' }} />
    </div>
  );
}

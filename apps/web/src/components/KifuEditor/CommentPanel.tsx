import { useRef, useState, useEffect } from 'react';
import type { GameNode } from '@kifuflow/core';

const COORD = 'ABCDEFGHJKLMNOPQRST';

function demoSummary(node: GameNode, boardSize = 19): string {
  if (!node.move) return '示範';
  const col = node.move.type === 'stone' ? (COORD[node.move.x] ?? '?') : '–';
  const row = node.move.type === 'stone' ? boardSize - node.move.y : 0;
  let len = 0;
  let n: GameNode | null = node;
  while (n) { if (n.move) len++; n = n.children[0] ?? null; }
  return node.move.type === 'stone' ? `${col}${row} 起 ${len}手` : `Pass 起 ${len}手`;
}

interface CommentPanelProps {
  comment?: string;
  moveNumber: number;
  boardSize?: number;
  demoVariations: GameNode[];
  pendingDemo: boolean;
  onUpdate: (text: string) => void;
  onStartDemo: () => void;
  onNavigateToDemo: (nodeId: string) => void;
}

export function CommentPanel({
  comment, moveNumber, boardSize = 19,
  demoVariations, pendingDemo,
  onUpdate, onStartDemo, onNavigateToDemo,
}: CommentPanelProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment ?? '');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync when navigating to a different node
  useEffect(() => {
    setDraft(comment ?? '');
    if (textareaRef.current) textareaRef.current.value = comment ?? '';
    setEditing(false);
  }, [comment, moveNumber]);

  const startEdit = () => {
    setEditing(true);
    setTimeout(() => { textareaRef.current?.focus(); }, 0);
  };

  const commit = () => { setEditing(false); onUpdate(draft); };

  return (
    <div className="rounded-xl overflow-hidden"
      style={{ background:'linear-gradient(135deg,rgba(19,36,68,0.9) 0%,rgba(13,27,52,0.9) 100%)', border:'1px solid rgba(255,255,255,0.1)' }}>

      {/* Header */}
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
        <span className="text-[11px] font-bold tracking-widest uppercase" style={{ color:'#4d6b8a' }}>評語</span>
        {moveNumber > 0 && (
          <span className="text-[11px] px-2 py-0.5 rounded-full font-mono font-semibold"
            style={{ background:'rgba(251,191,36,0.18)', color:'#fcd34d', border:'1px solid rgba(251,191,36,0.35)' }}>
            第 {moveNumber} 手
          </span>
        )}

        <div className="ml-auto flex items-center gap-2">
          {pendingDemo ? (
            <span className="flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full animate-pulse"
              style={{ background:'rgba(6,182,212,0.2)', color:'#22d3ee', border:'1px solid rgba(6,182,212,0.5)' }}>
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 inline-block" />
              在棋盤落子開始記錄
            </span>
          ) : (
            <button onClick={onStartDemo}
              className="flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full transition-all"
              style={{ background:'rgba(6,182,212,0.12)', color:'#67e8f9', border:'1px solid rgba(6,182,212,0.28)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(6,182,212,0.22)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(6,182,212,0.12)')}
              title="從此手新增示範變化圖">
              ＋ 新增示範
            </button>
          )}

          <button onClick={editing ? commit : startEdit}
            className="text-[11px] px-2.5 py-1 rounded-full transition-all"
            style={{ background:'rgba(255,255,255,0.07)', color:'#7f9ec4', border:'1px solid rgba(255,255,255,0.12)' }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.13)'; (e.currentTarget as HTMLElement).style.color='#e2e8f0'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background='rgba(255,255,255,0.07)'; (e.currentTarget as HTMLElement).style.color='#7f9ec4'; }}>
            {editing ? '完成' : '編輯'}
          </button>
        </div>
      </div>

      {/* Comment body */}
      <div className="px-4 pb-3" style={{ minHeight: '4.5rem' }}>
        {editing ? (
          <textarea ref={textareaRef}
            defaultValue={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Escape') commit(); }}
            placeholder="在此輸入評語…"
            rows={3}
            className="w-full bg-transparent resize-none focus:outline-none leading-relaxed text-sm"
            style={{ color:'#cbd5e1', caretColor:'#fbbf24' }}
          />
        ) : (
          <div onClick={startEdit} className="cursor-text">
            {comment
              ? <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color:'#cbd5e1' }}>{comment}</p>
              : <p className="text-sm italic select-none" style={{ color:'#2d4a6a' }}>點擊新增評語…</p>
            }
          </div>
        )}
      </div>

      {/* Demo variations */}
      {demoVariations.length > 0 && (
        <div className="px-4 py-2.5 border-t flex flex-wrap gap-2 items-center"
          style={{ borderColor:'rgba(255,255,255,0.07)' }}>
          <span className="text-[11px] mr-1 self-center" style={{ color:'#4d6b8a' }}>示範變化：</span>
          {demoVariations.map((demo, i) => (
            <button key={demo.id} onClick={() => onNavigateToDemo(demo.id)}
              className="flex items-center gap-1.5 text-xs px-3 py-1 rounded-full transition-all"
              style={{ background:'rgba(6,182,212,0.14)', color:'#67e8f9', border:'1px solid rgba(6,182,212,0.35)' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(6,182,212,0.26)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(6,182,212,0.14)')}>
              <span style={{ color:'#22d3ee' }}>▶</span>
              <span>示範 {i + 1}</span>
              <span className="text-[10px]" style={{ color:'#0e9db8' }}>{demoSummary(demo, boardSize)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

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
  return node.move.type === 'stone' ? `${col}${row}·${len}手` : `Pass·${len}手`;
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
  demoVariations,
  onUpdate, onNavigateToDemo,
}: CommentPanelProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment ?? '');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setDraft(comment ?? '');
    if (textareaRef.current) textareaRef.current.value = comment ?? '';
    setEditing(false);
  }, [comment, moveNumber]);

  const startEdit = () => {
    setEditing(true);
    setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const commit = () => { setEditing(false); onUpdate(draft); };

  return (
    <div className="flex flex-col gap-3">

      {/* Section header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold tracking-widest uppercase select-none" style={{ color:'#5a8aaa' }}>
            評語
          </span>
          {moveNumber > 0 && (
            <span className="text-[11px] px-1.5 py-0.5 rounded-md font-mono"
              style={{ background:'rgba(251,191,36,0.14)', color:'#fcd34d', border:'1px solid rgba(251,191,36,0.28)' }}>
              #{moveNumber}
            </span>
          )}
        </div>
        <button
          onClick={editing ? commit : startEdit}
          className="btn-ghost text-[11px] px-2 py-1"
          style={editing
            ? { background:'rgba(251,191,36,0.15)', color:'#fcd34d', borderColor:'rgba(251,191,36,0.35)' }
            : undefined}
        >
          {editing ? '✓ 儲存' : '編輯'}
        </button>
      </div>

      {/* Comment body */}
      <div
        className="rounded-xl p-3 transition-all duration-200 min-h-[80px]"
        style={{
          background: editing ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.03)',
          border: editing ? '1px solid rgba(251,191,36,0.3)' : '1px solid rgba(255,255,255,0.07)',
        }}
      >
        {editing ? (
          <textarea
            ref={textareaRef}
            defaultValue={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => { if (e.key === 'Escape') commit(); }}
            placeholder="在此輸入評語…"
            rows={4}
            className="w-full bg-transparent resize-none focus:outline-none leading-relaxed text-sm animate-fade-in-up"
            style={{ color:'#cbd5e1', caretColor:'#fbbf24' }}
          />
        ) : (
          <div onClick={startEdit} className="cursor-text group">
            {comment
              ? <p className="text-sm leading-relaxed whitespace-pre-wrap group-hover:text-slate-200 transition-colors" style={{ color:'#94b8d8' }}>{comment}</p>
              : <p className="text-sm italic select-none" style={{ color:'#4a7aaa' }}>點擊新增評語…</p>
            }
          </div>
        )}
      </div>

      {/* Demo variations */}
      {demoVariations.length > 0 && (
        <div className="flex flex-col gap-1.5 animate-fade-in-up">
          <span className="text-[10px] font-bold tracking-widest uppercase select-none" style={{ color:'#5a8aaa' }}>
            示範變化
          </span>
          {demoVariations.map((demo, i) => (
            <button
              key={demo.id}
              onClick={() => onNavigateToDemo(demo.id)}
              className="btn-ghost w-full justify-between px-3 py-2 rounded-xl text-xs"
              style={{ background:'rgba(6,182,212,0.08)', color:'#4fb8d0', borderColor:'rgba(6,182,212,0.22)' }}
            >
              <span className="flex items-center gap-2">
                <span style={{ color:'#22d3ee' }}>▶</span>
                示範 {i + 1}
              </span>
              <span style={{ color:'#3ab8cc', fontSize:10 }}>{demoSummary(demo, boardSize)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

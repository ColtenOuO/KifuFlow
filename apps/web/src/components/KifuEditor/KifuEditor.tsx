import { useRef, useEffect, useCallback } from 'react';
import { Board } from '../Board/Board';
import { MoveTree } from '../MoveTree/MoveTree';
import { CommentPanel } from './CommentPanel';
import { useGame } from '../../hooks/useGame';
import type { GameNode } from '@kifuflow/core';

function isInDemoVariation(node: GameNode): boolean {
  let n: GameNode | null = node;
  while (n) { if (n.isDemoVariation) return true; n = n.parent; }
  return false;
}

export function KifuEditor() {
  const {
    tree, currentNode, boardState, lastMove,
    branchMoves, demoVariations, pendingDemo,
    goForward, goBackward, goToStart, goToEnd, goToNode,
    placeStone, pass, deleteCurrentNode,
    updateComment, startDemoVariation, cancelDemoVariation, exitDemoVariation,
    loadSGF, exportSGF, canGoBack, canGoForward,
  } = useGame();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const inDemo = isInDemoVariation(currentNode);
  const isVariation = !!currentNode.parent &&
    currentNode.parent.children.length > 1 &&
    currentNode.parent.children[0].id !== currentNode.id &&
    !inDemo;

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); goForward(); }
      if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')   { e.preventDefault(); goBackward(); }
      if (e.key === 'Home')  { e.preventDefault(); goToStart(); }
      if (e.key === 'End')   { e.preventDefault(); goToEnd(); }
      if (e.key === 'Escape' && pendingDemo) { e.preventDefault(); cancelDemoVariation(); }
      if (e.key === 'Escape' && inDemo)      { e.preventDefault(); exitDemoVariation(); }
      if ((e.metaKey || e.ctrlKey) && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault(); deleteCurrentNode();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [goForward, goBackward, goToStart, goToEnd, deleteCurrentNode, pendingDemo, cancelDemoVariation, inDemo, exitDemoVariation]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => { const t = ev.target?.result as string; if (t) loadSGF(t); };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  }, [loadSGF]);

  const handleExport = useCallback(() => {
    const blob = new Blob([exportSGF()], { type: 'application/x-go-sgf' });
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob), download: 'game.sgf',
    });
    a.click(); URL.revokeObjectURL(a.href);
  }, [exportSGF]);

  const { metadata } = tree;

  return (
    <div className="flex flex-col h-full min-h-0" style={{ background: '#0b1628' }}>

      {/* ── Header ── */}
      <header className="flex items-center gap-3 px-5 py-2.5 shrink-0 border-b"
        style={{
          background: 'linear-gradient(135deg,#12243f 0%,#0d1c38 50%,#0b1628 100%)',
          borderColor: 'rgba(255,255,255,0.08)',
        }}>

        <span className="font-black tracking-wide text-xl select-none"
          style={{ background: 'linear-gradient(90deg,#fbbf24,#f97316)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          KifuFlow
        </span>
        <span className="text-slate-700">|</span>

        <HBtn onClick={() => fileInputRef.current?.click()}>匯入 SGF</HBtn>
        <HBtn onClick={handleExport}>匯出 SGF</HBtn>
        <input ref={fileInputRef} type="file" accept=".sgf" className="hidden" onChange={handleFileChange} />

        {pendingDemo && (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full border text-xs"
            style={{ background:'rgba(6,182,212,0.15)', borderColor:'rgba(6,182,212,0.45)', color:'#67e8f9' }}>
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse inline-block" />
            示範錄製中 — 在棋盤落子開始
            <button onClick={cancelDemoVariation} className="ml-1 opacity-70 hover:opacity-100">✕</button>
          </div>
        )}

        <div className="ml-auto flex items-center gap-4 text-xs font-mono" style={{ color:'#7f9ec4' }}>
          {metadata.playerBlack && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full inline-block border"
                style={{ background:'#111', borderColor:'#666' }} />
              {metadata.playerBlack}{metadata.rankBlack ? ` ${metadata.rankBlack}` : ''}
            </span>
          )}
          {metadata.playerWhite && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full inline-block border"
                style={{ background:'#e8e8e8', borderColor:'#aaa' }} />
              {metadata.playerWhite}{metadata.rankWhite ? ` ${metadata.rankWhite}` : ''}
            </span>
          )}
          {metadata.result && <span style={{ color:'#fbbf24', fontWeight:700 }}>{metadata.result}</span>}
        </div>
      </header>

      {/* ── Body ── */}
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* Left: Board + Comment */}
        <div className="flex flex-col flex-1 min-w-0 min-h-0 p-5 gap-4 overflow-hidden"
          style={{ background: 'radial-gradient(ellipse at 40% 30%, #132240 0%, #0b1628 70%)' }}>

          <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
            <div className="h-full aspect-square rounded-xl overflow-hidden board-glow">
              <Board
                size={metadata.boardSize} state={boardState} lastMove={lastMove}
                annotations={currentNode.annotations} branchMoves={branchMoves}
                onPlace={placeStone} editable
              />
            </div>
          </div>

          {/* Status bar */}
          <div className="shrink-0 flex items-center justify-between px-4 py-2 rounded-xl"
            style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.07)' }}>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-full inline-block border"
                style={boardState.nextTurn === 'black'
                  ? { background:'#111', borderColor:'#666' }
                  : { background:'#e8e8e8', borderColor:'#aaa' }} />
              <span className="text-xs font-mono" style={{ color:'#7f9ec4' }}>
                {boardState.nextTurn === 'black' ? '黑方' : '白方'}落子
              </span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-black font-mono leading-none" style={{ color:'#fbbf24' }}>
                {currentNode.moveNumber}
              </span>
              <span className="text-xs" style={{ color:'#4d6b8a' }}>手</span>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono" style={{ color:'#7f9ec4' }}>
              <span title="黑方提子">⚫ {boardState.captures.black}</span>
              <span title="白方提子">⚪ {boardState.captures.white}</span>
            </div>
          </div>

          <div className="shrink-0">
            <CommentPanel
              comment={currentNode.comment}
              moveNumber={currentNode.moveNumber}
              boardSize={metadata.boardSize}
              demoVariations={demoVariations}
              pendingDemo={pendingDemo}
              onUpdate={updateComment}
              onStartDemo={startDemoVariation}
              onNavigateToDemo={goToNode}
            />
          </div>
        </div>

        {/* ── Sidebar ── */}
        <aside className="w-60 shrink-0 flex flex-col border-l"
          style={{ background: 'linear-gradient(180deg,#0e1e36 0%,#0b1628 100%)', borderColor:'rgba(255,255,255,0.07)' }}>

          {/* Game info */}
          <div className="px-3 py-3 border-b space-y-1.5 shrink-0" style={{ borderColor:'rgba(255,255,255,0.06)' }}>
            <InfoRow label="棋盤" value={`${metadata.boardSize}×${metadata.boardSize}`} />
            <InfoRow label="貼目" value={String(metadata.komi)} />
            <InfoRow label="輪到" value={boardState.nextTurn === 'black' ? '⚫ 黑' : '⚪ 白'}
              valueStyle={boardState.nextTurn === 'black' ? { color:'#e2e8f0' } : { color:'#fef3c7' }} />
            <InfoRow label="手數" value={String(currentNode.moveNumber)} />
            <InfoRow label="提子" value={`⚫${boardState.captures.black}  ⚪${boardState.captures.white}`} />
            {metadata.event && <InfoRow label="比賽" value={metadata.event} truncate />}
          </div>

          {/* Status badges */}
          {(inDemo || isVariation || currentNode.children.length > 1) && (
            <div className="flex flex-wrap gap-1.5 px-3 py-2 border-b shrink-0" style={{ borderColor:'rgba(255,255,255,0.06)' }}>
              {inDemo     && <Badge preset="cyan">⑂ 示範變化中</Badge>}
              {isVariation && <Badge preset="violet">⑂ 變化圖中</Badge>}
              {currentNode.children.length > 1 && <Badge preset="amber">{currentNode.children.length} 個後續</Badge>}
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center justify-center flex-wrap gap-1.5 px-3 py-3 border-b shrink-0"
            style={{ borderColor:'rgba(255,255,255,0.06)' }}>
            <NavBtn onClick={goToStart}  disabled={!canGoBack}    title="到開頭 (Home)">⏮</NavBtn>
            <NavBtn onClick={goBackward} disabled={!canGoBack}    title="上一手 (←)">◀</NavBtn>
            <NavBtn onClick={goForward}  disabled={!canGoForward} title="下一手 (→)" variant="cyan">▶</NavBtn>
            <NavBtn onClick={goToEnd}    disabled={!canGoForward} title="到結尾 (End)">⏭</NavBtn>
            <div className="w-px h-5 mx-0.5" style={{ background:'rgba(255,255,255,0.1)' }} />
            <NavBtn onClick={pass}               title="虛手">Pass</NavBtn>
            <NavBtn onClick={deleteCurrentNode}  disabled={!currentNode.parent} title="刪除此手" variant="danger">✕</NavBtn>
            {inDemo && (
              <NavBtn onClick={exitDemoVariation} title="結束示範，返回原局" variant="cyan">↩ 結束示範</NavBtn>
            )}
          </div>

          {/* Move tree */}
          <div className="flex-1 min-h-0 overflow-hidden px-1 pt-1">
            <MoveTree root={tree.root} currentId={currentNode.id} boardSize={metadata.boardSize} onSelect={goToNode} />
          </div>
        </aside>
      </div>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────

function HBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick}
      className="text-xs px-3 py-1.5 rounded-lg transition-all"
      style={{ background:'rgba(255,255,255,0.07)', color:'#94b8d8', border:'1px solid rgba(255,255,255,0.12)' }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.13)'; (e.currentTarget as HTMLElement).style.color = '#e2e8f0'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.07)'; (e.currentTarget as HTMLElement).style.color = '#94b8d8'; }}
    >{children}</button>
  );
}

function InfoRow({ label, value, valueStyle, truncate = false }:
  { label: string; value: string; valueStyle?: React.CSSProperties; truncate?: boolean }) {
  return (
    <div className="flex justify-between gap-2 text-xs">
      <span style={{ color:'#4d6b8a' }}>{label}</span>
      <span style={{ color:'#94b8d8', ...(valueStyle ?? {}), ...(truncate ? { overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', maxWidth:'7rem' } : {}) }}>
        {value}
      </span>
    </div>
  );
}

const BADGE_STYLES = {
  cyan:   { background:'rgba(6,182,212,0.18)',   color:'#67e8f9', border:'1px solid rgba(6,182,212,0.4)' },
  violet: { background:'rgba(139,92,246,0.18)',  color:'#c4b5fd', border:'1px solid rgba(139,92,246,0.4)' },
  amber:  { background:'rgba(251,191,36,0.18)',  color:'#fcd34d', border:'1px solid rgba(251,191,36,0.4)' },
};
function Badge({ children, preset }: { children: React.ReactNode; preset: keyof typeof BADGE_STYLES }) {
  return <span className="text-[11px] px-2 py-0.5 rounded-full" style={BADGE_STYLES[preset]}>{children}</span>;
}

const NAV_BASE = 'px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all disabled:opacity-25 disabled:cursor-not-allowed';
const NAV_STYLES = {
  default: { background:'rgba(255,255,255,0.07)', color:'#94b8d8', border:'1px solid rgba(255,255,255,0.12)' },
  cyan:    { background:'rgba(6,182,212,0.18)',   color:'#22d3ee', border:'1px solid rgba(6,182,212,0.35)' },
  danger:  { background:'rgba(239,68,68,0.12)',   color:'#f87171', border:'1px solid rgba(239,68,68,0.3)' },
};
function NavBtn({ onClick, disabled, title, children, variant = 'default' }:
  { onClick: () => void; disabled?: boolean; title?: string; children: React.ReactNode; variant?: keyof typeof NAV_STYLES }) {
  return (
    <button onClick={onClick} disabled={disabled} title={title}
      className={NAV_BASE} style={NAV_STYLES[variant]}>
      {children}
    </button>
  );
}

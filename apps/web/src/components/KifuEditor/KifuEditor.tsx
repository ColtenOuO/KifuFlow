import { useRef, useEffect, useCallback, useState, type ChangeEvent } from 'react';
import { Board } from '../Board/Board';
import { MoveTree } from '../MoveTree/MoveTree';
import { CommentPanel } from './CommentPanel';
import { SetupModal } from './SetupModal';
import { useGame } from '../../hooks/useGame';
import type { GameNode } from '@kifuflow/core';
import type { NumberedMove } from '../Board/Board';

// ── Helpers ───────────────────────────────────────────────────────────────

function isInDemoVariation(node: GameNode): boolean {
  let n: GameNode | null = node;
  while (n) { if (n.isDemoVariation) return true; n = n.parent; }
  return false;
}

function getDemoNumberedMoves(node: GameNode): NumberedMove[] {
  let demoRoot: GameNode | null = null;
  let n: GameNode | null = node;
  while (n) { if (n.isDemoVariation) { demoRoot = n; break; } n = n.parent; }
  if (!demoRoot) return [];

  const path: GameNode[] = [];
  n = node;
  while (n) { path.unshift(n); if (n === demoRoot) break; n = n.parent; }

  const result: NumberedMove[] = [];
  let num = 1;
  for (const pathNode of path) {
    if (pathNode.move?.type === 'stone') {
      result.push({ x: pathNode.move.x, y: pathNode.move.y, num: num++ });
    }
  }
  return result;
}

// ── Main component ────────────────────────────────────────────────────────

export function KifuEditor() {
  const {
    tree, currentNode, boardState, lastMove,
    branchMoves, demoVariations, pendingDemo,
    goForward, goBackward, goToStart, goToEnd, goToNode,
    placeStone, pass, deleteCurrentNode,
    updateComment, startDemoVariation, cancelDemoVariation, exitDemoVariation,
    pendingEdit, editConflicts,
    startEditMove, cancelEditMove, tryEditMove, confirmEditMove, cancelEditConflicts,
    initGame, loadSGF, exportSGF, canGoBack, canGoForward,
  } = useGame();

  const [showSetup, setShowSetup] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inDemo = isInDemoVariation(currentNode);
  const isBlackTurn = boardState.nextTurn === 'black';
  const { metadata } = tree;

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); goForward(); }
      if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')   { e.preventDefault(); goBackward(); }
      if (e.key === 'Home')  { e.preventDefault(); goToStart(); }
      if (e.key === 'End')   { e.preventDefault(); goToEnd(); }
      if (e.key === 'Escape' && pendingDemo)  { e.preventDefault(); cancelDemoVariation(); }
      if (e.key === 'Escape' && inDemo)       { e.preventDefault(); exitDemoVariation(); }
      if (e.key === 'Escape' && pendingEdit)  { e.preventDefault(); cancelEditMove(); }
      if ((e.metaKey || e.ctrlKey) && (e.key === 'Delete' || e.key === 'Backspace')) {
        e.preventDefault(); deleteCurrentNode();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [goForward, goBackward, goToStart, goToEnd, deleteCurrentNode, pendingDemo, cancelDemoVariation, inDemo, exitDemoVariation, pendingEdit, cancelEditMove]);

  const handleFileChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const t = ev.target?.result as string;
      if (t) { loadSGF(t); setShowSetup(false); }
    };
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

  const handleSetupStart = useCallback((data: Parameters<typeof initGame>[0]) => {
    initGame(data);
    setShowSetup(false);
  }, [initGame]);

  const handleSetupImport = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return (
    <div className="flex flex-col h-full" style={{ background: '#0c0a07' }}>

      {/* Setup modal */}
      {showSetup && (
        <SetupModal onStart={handleSetupStart} onImport={handleSetupImport} />
      )}

      {/* ══ Header ══ */}
      <header className="flex items-center h-11 px-4 gap-3 shrink-0"
        style={{
          background: 'linear-gradient(to bottom, #1a1510, #141008)',
          borderBottom: '1px solid rgba(210,165,80,0.12)',
        }}>

        <button
          onClick={() => setShowSetup(true)}
          className="font-black text-xl tracking-wide select-none logo-shimmer"
          style={{
            background: 'linear-gradient(90deg,#f5a020,#e07818,#f5a020)',
            backgroundSize: '200% auto',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            border: 'none',
            cursor: 'pointer',
          }}>
          KifuFlow
        </button>

        <div className="w-px h-4 shrink-0" style={{ background: 'rgba(210,165,80,0.15)' }} />

        <button className="btn-ghost" onClick={() => fileInputRef.current?.click()}>↑ 匯入</button>
        <button className="btn-ghost" onClick={handleExport}>↓ 匯出</button>
        <input ref={fileInputRef} type="file" accept=".sgf" className="hidden" onChange={handleFileChange} />

        {pendingDemo && (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full text-xs animate-fade-in-up"
            style={{ background:'rgba(6,182,212,0.1)', border:'1px solid rgba(6,182,212,0.28)', color:'#5dd4ed' }}>
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
            示範錄製中
            <button onClick={cancelDemoVariation} className="opacity-60 hover:opacity-100 ml-1 transition-opacity">✕</button>
          </div>
        )}
        {pendingEdit && !editConflicts && (
          <div className="flex items-center gap-2 px-3 py-1 rounded-full text-xs animate-fade-in-up"
            style={{ background:'rgba(251,191,36,0.1)', border:'1px solid rgba(251,191,36,0.3)', color:'#fcd34d' }}>
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-pulse" />
            修改手位中 — 點擊棋盤新落點
            <button onClick={cancelEditMove} className="opacity-60 hover:opacity-100 ml-1 transition-opacity">✕</button>
          </div>
        )}

        <div className="flex-1" />

        <span className="text-[11px] font-mono shrink-0" style={{ color:'#8a6840' }}>
          {metadata.boardSize}×{metadata.boardSize} · 貼{metadata.komi}目
        </span>

        {(metadata.playerBlack || metadata.playerWhite) && (
          <div className="flex items-center gap-2 animate-slide-in-right">
            {metadata.playerBlack && <PlayerChip color="black" name={metadata.playerBlack} rank={metadata.rankBlack} />}
            <span className="text-[10px]" style={{ color:'#6a4e28' }}>vs</span>
            {metadata.playerWhite && <PlayerChip color="white" name={metadata.playerWhite} rank={metadata.rankWhite} />}
          </div>
        )}
        {metadata.result && (
          <span className="text-xs font-bold animate-badge-pop px-2 py-0.5 rounded-full"
            style={{ background:'rgba(245,160,30,0.15)', color:'#f5a020', border:'1px solid rgba(245,160,30,0.3)' }}>
            {metadata.result}
          </span>
        )}
      </header>

      {/* ══ Edit-move conflict dialog ══ */}
      {editConflicts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in"
          style={{ background: 'rgba(5,4,2,0.88)' }}>
          <div className="w-[360px] rounded-2xl p-6 animate-modal-in"
            style={{
              background: 'linear-gradient(160deg, #1c1610 0%, #110e08 100%)',
              border: '1px solid rgba(245,160,30,0.22)',
              boxShadow: '0 40px 100px rgba(0,0,0,0.85)',
            }}>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-base">⚠</span>
              <span className="text-sm font-bold" style={{ color:'#fcd34d' }}>後續手數矛盾</span>
            </div>
            <p className="text-xs mb-3 leading-relaxed" style={{ color:'#9a7a4a' }}>
              修改此手位置後，以下手數將因位置衝突而失效：
            </p>
            <div className="flex flex-col gap-1.5 mb-4 max-h-40 overflow-y-auto">
              {editConflicts.map(c => (
                <div key={c.moveNumber} className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs"
                  style={{ background:'rgba(220,60,40,0.1)', border:'1px solid rgba(220,60,40,0.18)', color:'#f08070' }}>
                  <span className="font-mono font-bold" style={{ color:'#e07060' }}>#{c.moveNumber}</span>
                  <span className="font-mono">{c.label}</span>
                  <span className="ml-auto text-[10px]" style={{ color:'#9a5040' }}>衝突</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] mb-5 leading-relaxed" style={{ color:'#7a5a30' }}>
              衝突手數將保留在棋譜中，但計算棋盤時會被略過。
            </p>
            <div className="flex gap-2">
              <button className="btn-action flex-1 text-sm" onClick={cancelEditConflicts}>取消</button>
              <button
                className="flex-1 py-2.5 rounded-full text-sm font-semibold select-none cursor-pointer transition-all duration-150"
                style={{ background:'rgba(220,60,40,0.15)', color:'#f08070', border:'1px solid rgba(220,60,40,0.3)' }}
                onClick={confirmEditMove}>
                仍要修改
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ Three-column body ══ */}
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* ── Left: Move Tree ── */}
        <aside className="w-44 shrink-0 flex flex-col"
          style={{
            background: 'linear-gradient(to bottom, #131008, #0e0c07)',
            borderRight: '1px solid rgba(210,165,80,0.08)',
          }}>
          <div className="flex items-center justify-between px-3 py-2 shrink-0"
            style={{ borderBottom: '1px solid rgba(210,165,80,0.07)' }}>
            <span className="text-[10px] font-bold tracking-widest uppercase select-none" style={{ color:'#8a6840' }}>棋譜</span>
            <span className="text-[11px] font-mono font-semibold" style={{ color:'#9a7850' }}>
              {currentNode.moveNumber} 手
            </span>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <MoveTree root={tree.root} currentId={currentNode.id} boardSize={metadata.boardSize} onSelect={goToNode} />
          </div>
        </aside>

        {/* ── Center: Board ── */}
        <main className="flex-1 flex items-center justify-center min-w-0 min-h-0 p-3"
          style={{ background: 'radial-gradient(ellipse at 50% 42%, #231807 0%, #130e06 45%, #0c0a07 70%)' }}>
          <div className="h-full aspect-square board-glow rounded-2xl overflow-hidden">
            <Board
              size={metadata.boardSize}
              state={boardState}
              lastMove={lastMove}
              annotations={currentNode.annotations}
              branchMoves={branchMoves}
              numberedMoves={inDemo ? getDemoNumberedMoves(currentNode) : undefined}
              onPlace={pendingEdit ? tryEditMove : placeStone}
              editable
            />
          </div>
        </main>

        {/* ── Right: Control Panel ── */}
        <aside className="w-64 shrink-0 flex flex-col overflow-y-auto"
          style={{
            background: 'linear-gradient(to bottom, #131008, #0e0c07)',
            borderLeft: '1px solid rgba(210,165,80,0.08)',
          }}>

          {/* Turn card */}
          <div className="px-4 pt-4 pb-3 shrink-0"
            style={{ borderBottom: '1px solid rgba(210,165,80,0.07)' }}>
            <div className="flex items-center gap-3 px-3 py-3 rounded-2xl"
              style={{
                background: isBlackTurn
                  ? 'rgba(255,255,255,0.03)'
                  : 'rgba(255,248,220,0.05)',
                border: `1px solid ${isBlackTurn ? 'rgba(255,255,255,0.07)' : 'rgba(245,200,100,0.12)'}`,
              }}>
              <span
                className="w-10 h-10 rounded-full shrink-0 animate-stone-pulse"
                style={isBlackTurn
                  ? { background:'radial-gradient(circle at 33% 30%, #555, #0a0a0a)', border:'2px solid #444', boxShadow:'inset 0 2px 4px rgba(255,255,255,0.08), 0 4px 14px rgba(0,0,0,0.9)' }
                  : { background:'radial-gradient(circle at 33% 30%, #ffffff, #cacaca)', border:'2px solid #b8b0a0', boxShadow:'inset 0 2px 4px rgba(255,255,255,0.9), 0 4px 14px rgba(0,0,0,0.5)' }}
              />
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold leading-tight" style={{ color: isBlackTurn ? '#d8d0c0' : '#f8f0dc' }}>
                  {isBlackTurn ? '黑方回合' : '白方回合'}
                </span>
                <span className="text-xs truncate" style={{ color:'#9a7a4a' }}>
                  {isBlackTurn ? (metadata.playerBlack || '黑棋') : (metadata.playerWhite || '白棋')}
                </span>
                <span className="text-[10px] mt-0.5 font-mono" style={{ color:'#7a5a30' }}>
                  提子 ⚫{boardState.captures.black} ⚪{boardState.captures.white}
                </span>
              </div>
              <div className="ml-auto shrink-0">
                <span
                  key={currentNode.moveNumber}
                  className="text-5xl font-black font-mono leading-none animate-glow-amber-text"
                  style={{ color:'#f5a020' }}>
                  {currentNode.moveNumber}
                </span>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="px-4 py-4 flex flex-col gap-3 shrink-0"
            style={{ borderBottom: '1px solid rgba(210,165,80,0.07)' }}>

            <div className="flex items-center justify-center gap-2">
              <button className="btn-round" onClick={goToStart}      disabled={!canGoBack}    title="到開頭 (Home)">⏮</button>
              <button className="btn-round" onClick={goBackward}     disabled={!canGoBack}    title="上一手 (←)">◀</button>
              <button className="btn-round-lg" onClick={() => goForward()} disabled={!canGoForward} title="下一手 (→)">▶</button>
              <button className="btn-round" onClick={goToEnd}        disabled={!canGoForward} title="到結尾 (End)">⏭</button>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button className="btn-inline" onClick={pass} disabled={pendingEdit}
                style={pendingEdit ? { opacity:0.2, cursor:'not-allowed' } : undefined}>Pass</button>
              <button
                className="btn-inline btn-inline-danger"
                onClick={deleteCurrentNode}
                disabled={!currentNode.parent || pendingEdit}
                style={(!currentNode.parent || pendingEdit) ? { opacity:0.2, cursor:'not-allowed' } : undefined}>
                ✕ 刪除
              </button>
              {inDemo && (
                <button className="btn-inline btn-inline-cyan animate-fade-in-up" onClick={exitDemoVariation}>
                  ↩ 結束示範
                </button>
              )}
              {!inDemo && currentNode.parent && currentNode.move?.type === 'stone' && (
                <button
                  className={`btn-inline animate-fade-in-up ${pendingEdit ? 'btn-inline-cyan' : ''}`}
                  onClick={pendingEdit ? cancelEditMove : startEditMove}>
                  {pendingEdit ? '✕ 取消' : '✎ 修改'}
                </button>
              )}
            </div>
          </div>

          {/* Status badges */}
          {(inDemo || currentNode.children.length > 1) && (
            <div className="px-4 py-2 flex flex-wrap gap-1.5 shrink-0"
              style={{ borderBottom: '1px solid rgba(210,165,80,0.06)' }}>
              {inDemo && <MiniTag color="cyan">⑂ 示範中</MiniTag>}
              {currentNode.children.length > 1 && <MiniTag color="amber">{currentNode.children.length} 個後續</MiniTag>}
            </div>
          )}

          {/* Demo add */}
          {!pendingDemo && (
            <div className="px-4 py-2.5 shrink-0" style={{ borderBottom: '1px solid rgba(210,165,80,0.06)' }}>
              <button onClick={startDemoVariation} className="btn-inline btn-inline-cyan w-full justify-center">
                ＋ 新增示範變化
              </button>
            </div>
          )}

          {/* Comment */}
          <div className="flex-1 px-4 py-3">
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
        </aside>
      </div>
    </div>
  );
}

// ── UI helpers ────────────────────────────────────────────────────────────

function PlayerChip({ color, name, rank }: { color: 'black' | 'white'; name: string; rank?: string }) {
  return (
    <span className="flex items-center gap-1.5 text-xs font-mono" style={{ color:'#9a7850' }}>
      <span className="w-3 h-3 rounded-full shrink-0 border"
        style={color === 'black'
          ? { background:'#1a1a1a', borderColor:'#555' }
          : { background:'#eeeeee', borderColor:'#999' }} />
      {name}{rank ? ` ${rank}` : ''}
    </span>
  );
}

const TAG = {
  cyan:  { bg:'rgba(6,182,212,0.1)',   color:'#5dd4ed', border:'rgba(6,182,212,0.25)' },
  amber: { bg:'rgba(245,160,30,0.12)', color:'#f5c060', border:'rgba(245,160,30,0.28)' },
};
function MiniTag({ color, children }: { color: keyof typeof TAG; children: React.ReactNode }) {
  const s = TAG[color];
  return (
    <span className="text-[11px] px-2 py-0.5 rounded-full font-medium animate-badge-pop"
      style={{ background:s.bg, color:s.color, border:`1px solid ${s.border}` }}>
      {children}
    </span>
  );
}

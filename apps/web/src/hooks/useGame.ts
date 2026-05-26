import { useState, useCallback } from 'react';
import {
  parseSGF,
  sgfToGameTree,
  gameTreeToSGF,
  computeBoardState,
  applyMove,
  type GameTree,
  type GameNode,
  type BoardState,
  type Color,
  type StoneMove,
} from '@kifuflow/core';
import type { BranchMove } from '../components/Board/Board';

function defaultTree(): GameTree {
  const root: GameNode = {
    id: crypto.randomUUID(),
    properties: new Map(),
    children: [],
    parent: null,
    moveNumber: 0,
  };
  return { root, metadata: { boardSize: 19, komi: 6.5 } };
}

export function useGame() {
  const [tree, setTree] = useState<GameTree>(defaultTree);
  const [currentNode, setCurrentNode] = useState<GameNode>(() => tree.root);
  const [boardState, setBoardState] = useState<BoardState>(() =>
    computeBoardState(tree.root, tree.metadata.boardSize),
  );
  // When true, the very next stone placed becomes the root of a demo variation branch
  const [pendingDemo, setPendingDemo] = useState(false);

  const navigate = useCallback((node: GameNode, gameTree?: GameTree) => {
    const t = gameTree ?? tree;
    setCurrentNode(node);
    setBoardState(computeBoardState(node, t.metadata.boardSize));
    setPendingDemo(false);
  }, [tree]);

  const goForward = useCallback((childIndex = 0) => {
    const child = currentNode.children[childIndex];
    if (child) navigate(child);
  }, [currentNode, navigate]);

  const goBackward = useCallback(() => {
    if (currentNode.parent) navigate(currentNode.parent);
  }, [currentNode, navigate]);

  const goToStart = useCallback(() => navigate(tree.root), [tree, navigate]);

  const goToEnd = useCallback(() => {
    let node = currentNode;
    while (node.children.length > 0) node = node.children[0];
    navigate(node);
  }, [currentNode, navigate]);

  const goToNode = useCallback((id: string) => {
    const find = (n: GameNode): GameNode | null => {
      if (n.id === id) return n;
      for (const c of n.children) {
        const found = find(c);
        if (found) return found;
      }
      return null;
    };
    const node = find(tree.root);
    if (node) navigate(node);
  }, [tree, navigate]);

  const placeStone = useCallback((x: number, y: number) => {
    const color: Color = boardState.nextTurn;
    const move = { type: 'stone' as const, color, x, y };
    const nextState = applyMove(boardState, move);
    if (!nextState) return;

    // Reuse existing child if identical move exists (unless we're in demo mode — always branch)
    if (!pendingDemo) {
      const existing = currentNode.children.find(
        c => c.move?.type === 'stone' && c.move.x === x && c.move.y === y && c.move.color === color,
      );
      if (existing) {
        setCurrentNode(existing);
        setBoardState(nextState);
        return;
      }
    }

    const newNode: GameNode = {
      id: crypto.randomUUID(),
      move,
      properties: new Map(),
      children: [],
      parent: currentNode,
      moveNumber: currentNode.moveNumber + 1,
      isDemoVariation: pendingDemo || undefined,
    };

    currentNode.children.push(newNode);
    setTree(t => ({ ...t }));
    setCurrentNode(newNode);
    setBoardState(nextState);
    setPendingDemo(false);
  }, [boardState, currentNode, pendingDemo]);

  const pass = useCallback(() => {
    const color: Color = boardState.nextTurn;
    const move = { type: 'pass' as const, color };
    const nextState = applyMove(boardState, move);
    if (!nextState) return;

    const existing = !pendingDemo && currentNode.children.find(
      c => c.move?.type === 'pass' && c.move.color === color,
    );
    if (existing) {
      setCurrentNode(existing);
      setBoardState(nextState);
      return;
    }

    const newNode: GameNode = {
      id: crypto.randomUUID(),
      move,
      properties: new Map(),
      children: [],
      parent: currentNode,
      moveNumber: currentNode.moveNumber + 1,
      isDemoVariation: pendingDemo || undefined,
    };
    currentNode.children.push(newNode);
    setTree(t => ({ ...t }));
    setCurrentNode(newNode);
    setBoardState(nextState);
    setPendingDemo(false);
  }, [boardState, currentNode, pendingDemo]);

  const deleteCurrentNode = useCallback(() => {
    const parent = currentNode.parent;
    if (!parent) return;
    parent.children = parent.children.filter(c => c.id !== currentNode.id);
    setTree(t => ({ ...t }));
    navigate(parent);
  }, [currentNode, navigate]);

  const updateComment = useCallback((text: string) => {
    currentNode.comment = text || undefined;
    if (text) currentNode.properties.set('C', [text]);
    else currentNode.properties.delete('C');
    setTree(t => ({ ...t }));
  }, [currentNode]);

  /** Arms demo mode: the next stone placed will be marked isDemoVariation=true */
  const startDemoVariation  = useCallback(() => setPendingDemo(true),  []);
  const cancelDemoVariation = useCallback(() => setPendingDemo(false), []);

  /** Navigate back to the node that started this demo branch */
  const exitDemoVariation = useCallback(() => {
    let n: GameNode | null = currentNode;
    while (n) {
      if (n.isDemoVariation && n.parent) { navigate(n.parent); return; }
      n = n.parent;
    }
  }, [currentNode, navigate]);

  const loadSGF = useCallback((sgfText: string) => {
    try {
      const parsed = parseSGF(sgfText);
      const newTree = sgfToGameTree(parsed);
      setTree(newTree);
      navigate(newTree.root, newTree);
    } catch (err) {
      console.error('Failed to load SGF:', err);
      alert(`SGF 解析失敗：${err instanceof Error ? err.message : String(err)}`);
    }
  }, [navigate]);

  const exportSGF = useCallback((): string => gameTreeToSGF(tree), [tree]);

  const lastMove = currentNode.move?.type === 'stone'
    ? { x: currentNode.move.x, y: currentNode.move.y }
    : null;

  // Demo variations attached to the current node (for CommentPanel)
  const demoVariations = currentNode.children.filter(c => c.isDemoVariation);

  // Ghost stones to show on the board for every possible next move
  const branchMoves: BranchMove[] = currentNode.children
    .map((child, i) => {
      if (child.move?.type !== 'stone') return null;
      const m = child.move as StoneMove;
      return { x: m.x, y: m.y, color: m.color, isDemo: !!child.isDemoVariation, index: i };
    })
    .filter((m): m is BranchMove => m !== null);

  return {
    tree,
    currentNode,
    boardState,
    lastMove,
    branchMoves,
    demoVariations,
    pendingDemo,
    goForward,
    goBackward,
    goToStart,
    goToEnd,
    goToNode,
    placeStone,
    pass,
    deleteCurrentNode,
    updateComment,
    startDemoVariation,
    cancelDemoVariation,
    exitDemoVariation,
    loadSGF,
    exportSGF,
    canGoBack: currentNode.parent !== null,
    canGoForward: currentNode.children.length > 0,
  };
}

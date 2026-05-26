import type { SGFTree, SGFNode } from './types';
import type { GameNode, GameTree, GameMetadata, MoveData } from '../game-tree/types';

// SGF uses 'a'=0 … 's'=18. y=0 is the top row.
function sgfCoordToXY(coord: string): { x: number; y: number } | null {
  if (coord === '' || coord === 'tt') return null; // pass
  if (coord.length !== 2) return null;
  const x = coord.charCodeAt(0) - 97;
  const y = coord.charCodeAt(1) - 97;
  return { x, y };
}

function xyToSgfCoord(x: number, y: number): string {
  return String.fromCharCode(97 + x) + String.fromCharCode(97 + y);
}

function makeNode(parent: GameNode | null, moveNumber: number): GameNode {
  return {
    id: crypto.randomUUID(),
    properties: new Map(),
    children: [],
    parent,
    moveNumber,
  };
}

function populateFromSGFNode(gameNode: GameNode, sgfNode: SGFNode): void {
  for (const [k, v] of sgfNode.properties) {
    gameNode.properties.set(k, v);
  }

  const comment = sgfNode.properties.get('C')?.[0];
  if (comment) gameNode.comment = comment;

  // Setup stones
  const setup: GameNode['setupStones'] = [];
  for (const coord of sgfNode.properties.get('AB') ?? []) {
    const pos = sgfCoordToXY(coord);
    if (pos) setup.push({ ...pos, color: 'black' });
  }
  for (const coord of sgfNode.properties.get('AW') ?? []) {
    const pos = sgfCoordToXY(coord);
    if (pos) setup.push({ ...pos, color: 'white' });
  }
  for (const coord of sgfNode.properties.get('AE') ?? []) {
    const pos = sgfCoordToXY(coord);
    if (pos) setup.push({ ...pos, color: 'empty' });
  }
  if (setup.length > 0) gameNode.setupStones = setup;

  // Demo variation flag (KifuFlow custom property KFD[1])
  if (sgfNode.properties.get('KFD')?.[0] === '1') {
    gameNode.isDemoVariation = true;
  }

  // Move
  const bMove = sgfNode.properties.get('B')?.[0];
  const wMove = sgfNode.properties.get('W')?.[0];
  if (bMove !== undefined) {
    const pos = sgfCoordToXY(bMove);
    gameNode.move = pos
      ? { type: 'stone', color: 'black', ...pos }
      : { type: 'pass', color: 'black' };
  } else if (wMove !== undefined) {
    const pos = sgfCoordToXY(wMove);
    gameNode.move = pos
      ? { type: 'stone', color: 'white', ...pos }
      : { type: 'pass', color: 'white' };
  }

  // Annotations
  const annotations: GameNode['annotations'] = [];
  for (const [prop, type] of [['CR', 'circle'], ['SQ', 'square'], ['TR', 'triangle'], ['MA', 'cross']] as const) {
    for (const coord of sgfNode.properties.get(prop) ?? []) {
      const pos = sgfCoordToXY(coord);
      if (pos) annotations.push({ type, ...pos });
    }
  }
  for (const labelStr of sgfNode.properties.get('LB') ?? []) {
    const [coord, label] = labelStr.split(':');
    const pos = sgfCoordToXY(coord);
    if (pos && label) annotations.push({ type: 'label', ...pos, label });
  }
  if (annotations.length > 0) gameNode.annotations = annotations;
}

function attachSubtree(sgfTree: SGFTree, parent: GameNode, moveCount: number): void {
  let lastNode = parent;
  let mc = moveCount;

  for (const sgfNode of sgfTree.nodes) {
    const node = makeNode(lastNode, mc);
    populateFromSGFNode(node, sgfNode);
    if (node.move) mc++;
    lastNode.children.push(node);
    lastNode = node;
  }

  for (const child of sgfTree.children) {
    attachSubtree(child, lastNode, mc);
  }
}

export function sgfToGameTree(sgfTrees: SGFTree[]): GameTree {
  if (sgfTrees.length === 0) throw new Error('No SGF game trees found');
  const mainTree = sgfTrees[0];
  if (mainTree.nodes.length === 0) throw new Error('Empty SGF game tree');

  const rootSGF = mainTree.nodes[0];

  const sizeStr = rootSGF.properties.get('SZ')?.[0] ?? '19';
  const boardSize = sizeStr.includes(':') ? parseInt(sizeStr) : parseInt(sizeStr);

  const metadata: GameMetadata = {
    boardSize: isNaN(boardSize) ? 19 : boardSize,
    komi: parseFloat(rootSGF.properties.get('KM')?.[0] ?? '6.5'),
    playerBlack: rootSGF.properties.get('PB')?.[0],
    rankBlack: rootSGF.properties.get('BR')?.[0],
    playerWhite: rootSGF.properties.get('PW')?.[0],
    rankWhite: rootSGF.properties.get('WR')?.[0],
    date: rootSGF.properties.get('DT')?.[0],
    event: rootSGF.properties.get('EV')?.[0],
    result: rootSGF.properties.get('RE')?.[0],
  };

  // Root game node (from first SGF node — usually just metadata, no move)
  const root = makeNode(null, 0);
  populateFromSGFNode(root, rootSGF);

  let lastNode = root;
  let moveCount = root.move ? 1 : 0;

  // Rest of the main sequence
  for (let i = 1; i < mainTree.nodes.length; i++) {
    const node = makeNode(lastNode, moveCount);
    populateFromSGFNode(node, mainTree.nodes[i]);
    if (node.move) moveCount++;
    lastNode.children.push(node);
    lastNode = node;
  }

  // Variation subtrees branch from the last node of the main sequence
  for (const child of mainTree.children) {
    attachSubtree(child, lastNode, moveCount);
  }

  return { root, metadata };
}

// ── Serializer ──────────────────────────────────────────────────────────────

function serializeMoveData(move: MoveData): string {
  if (move.type === 'pass') return '[]';
  return `[${xyToSgfCoord(move.x, move.y)}]`;
}

function serializeSetupStones(stones: NonNullable<GameNode['setupStones']>): string {
  const ab = stones.filter(s => s.color === 'black').map(s => `[${xyToSgfCoord(s.x, s.y)}]`).join('');
  const aw = stones.filter(s => s.color === 'white').map(s => `[${xyToSgfCoord(s.x, s.y)}]`).join('');
  const ae = stones.filter(s => s.color === 'empty').map(s => `[${xyToSgfCoord(s.x, s.y)}]`).join('');
  return (ab ? `AB${ab}` : '') + (aw ? `AW${aw}` : '') + (ae ? `AE${ae}` : '');
}

function serializeNode(node: GameNode, isRoot: boolean, metadata?: GameMetadata): string {
  let props = '';

  if (isRoot && metadata) {
    props += `GM[1]FF[4]CA[UTF-8]SZ[${metadata.boardSize}]KM[${metadata.komi}]`;
    if (metadata.playerBlack) props += `PB[${metadata.playerBlack}]`;
    if (metadata.rankBlack) props += `BR[${metadata.rankBlack}]`;
    if (metadata.playerWhite) props += `PW[${metadata.playerWhite}]`;
    if (metadata.rankWhite) props += `WR[${metadata.rankWhite}]`;
    if (metadata.date) props += `DT[${metadata.date}]`;
    if (metadata.event) props += `EV[${metadata.event}]`;
    if (metadata.result) props += `RE[${metadata.result}]`;
  }

  if (node.setupStones && node.setupStones.length > 0) {
    props += serializeSetupStones(node.setupStones);
  }

  if (node.isDemoVariation) props += 'KFD[1]';

  if (node.move) {
    const colorProp = node.move.color === 'black' ? 'B' : 'W';
    props += `${colorProp}${serializeMoveData(node.move)}`;
  }

  if (node.comment) {
    const escaped = node.comment.replace(/\\/g, '\\\\').replace(/]/g, '\\]');
    props += `C[${escaped}]`;
  }

  return `;${props}`;
}

function serializeSubtree(node: GameNode, isRoot: boolean, metadata?: GameMetadata): string {
  const nodeStr = serializeNode(node, isRoot, metadata);

  if (node.children.length === 0) {
    return nodeStr;
  }

  if (node.children.length === 1) {
    // Single child — inline in same sequence
    return nodeStr + '\n' + serializeSubtree(node.children[0], false);
  }

  // Multiple children — each becomes a variation tree
  const variations = node.children
    .map(child => `(\n${serializeSubtree(child, false)}\n)`)
    .join('\n');
  return nodeStr + '\n' + variations;
}

export function gameTreeToSGF(tree: GameTree): string {
  return `(\n${serializeSubtree(tree.root, true, tree.metadata)}\n)`;
}

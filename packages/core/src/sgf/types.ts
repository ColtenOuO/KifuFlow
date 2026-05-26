export interface SGFNode {
  properties: Map<string, string[]>;
}

export interface SGFTree {
  nodes: SGFNode[];
  children: SGFTree[];
}

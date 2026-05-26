import type { SGFNode, SGFTree } from './types';

class SGFParser {
  private pos = 0;

  constructor(private readonly input: string) {}

  parseCollection(): SGFTree[] {
    const trees: SGFTree[] = [];
    this.skipWS();
    while (this.pos < this.input.length) {
      if (this.input[this.pos] === '(') {
        trees.push(this.parseTree());
      } else {
        this.pos++;
      }
      this.skipWS();
    }
    return trees;
  }

  private parseTree(): SGFTree {
    this.eat('(');
    const nodes: SGFNode[] = [];
    const children: SGFTree[] = [];

    this.skipWS();
    while (this.pos < this.input.length && this.input[this.pos] === ';') {
      nodes.push(this.parseNode());
      this.skipWS();
    }
    while (this.pos < this.input.length && this.input[this.pos] === '(') {
      children.push(this.parseTree());
      this.skipWS();
    }

    this.eat(')');
    return { nodes, children };
  }

  private parseNode(): SGFNode {
    this.eat(';');
    const properties = new Map<string, string[]>();

    this.skipWS();
    while (this.pos < this.input.length && /[A-Z]/.test(this.input[this.pos])) {
      let ident = '';
      while (this.pos < this.input.length && /[A-Z]/.test(this.input[this.pos])) {
        ident += this.input[this.pos++];
      }

      const values: string[] = [];
      this.skipWS();
      while (this.pos < this.input.length && this.input[this.pos] === '[') {
        values.push(this.parsePropValue());
        this.skipWS();
      }
      properties.set(ident, values);
      this.skipWS();
    }

    return { properties };
  }

  private parsePropValue(): string {
    this.eat('[');
    let value = '';
    while (this.pos < this.input.length && this.input[this.pos] !== ']') {
      if (this.input[this.pos] === '\\') {
        this.pos++;
        if (this.pos < this.input.length) {
          // Escaped newlines are removed; other escaped chars are kept
          const ch = this.input[this.pos++];
          if (ch !== '\n' && ch !== '\r') value += ch;
        }
      } else {
        value += this.input[this.pos++];
      }
    }
    this.eat(']');
    return value;
  }

  private eat(char: string): void {
    if (this.input[this.pos] !== char) {
      throw new Error(`SGF parse error: expected '${char}' at position ${this.pos}, got '${this.input[this.pos] ?? 'EOF'}'`);
    }
    this.pos++;
  }

  private skipWS(): void {
    while (this.pos < this.input.length && /\s/.test(this.input[this.pos])) {
      this.pos++;
    }
  }
}

export function parseSGF(input: string): SGFTree[] {
  return new SGFParser(input).parseCollection();
}

// rangy 1.3.0 ships without types. Only the parts the reader uses.
declare module "rangy/lib/rangy-core.js" {
  interface RangyRange {
    startContainer: Node;
    startOffset: number;
    endContainer: Node;
    endOffset: number;
    setStart(node: Node, offset: number): void;
    setEnd(node: Node, offset: number): void;
    toString(): string;
    selectCharacters(container: Node, start: number, end: number): void;
    toCharacterRange(container: Node): { start: number; end: number };
  }
  const rangy: {
    initialized: boolean;
    init(): void;
    createRange(doc: Document | Node): RangyRange;
  };
  export default rangy;
}
declare module "rangy/lib/rangy-textrange";

/**
 * B-tree (order `order`) for sorted keys — O(log n) insert/search/range.
 * Used for sales ordered by createdAt and orderNumber prefixes.
 */
export class BTree<K, V> {
  private root: BTreeNode<K, V> | null = null;

  constructor(private readonly order = 32) {}

  get size(): number {
    return this.root?.count ?? 0;
  }

  insert(key: K, value: V): void {
    if (!this.root) {
      this.root = new BTreeNode<K, V>(true, this.order);
      this.root.keys.push(key);
      this.root.values.push(value);
      this.root.count = 1;
      return;
    }
    if (this.root.keys.length === 2 * this.order - 1) {
      const newRoot = new BTreeNode<K, V>(false, this.order);
      newRoot.children.push(this.root);
      this.splitChild(newRoot, 0);
      this.root = newRoot;
    }
    this.insertNonFull(this.root, key, value);
  }

  search(key: K, compare: (a: K, b: K) => number): V | undefined {
    return this.searchNode(this.root, key, compare);
  }

  /** Keys in [min, max] inclusive, ascending. */
  range(
    min: K,
    max: K,
    compare: (a: K, b: K) => number,
    limit = Infinity
  ): { key: K; value: V }[] {
    const out: { key: K; value: V }[] = [];
    this.rangeNode(this.root, min, max, compare, out, limit);
    return out;
  }

  /** Descending from max downward (newest-first lists). */
  rangeDesc(
    max: K,
    min: K,
    compare: (a: K, b: K) => number,
    limit = Infinity
  ): { key: K; value: V }[] {
    const asc = this.range(min, max, compare, limit);
    return asc.reverse();
  }

  clear(): void {
    this.root = null;
  }

  private compareDefault(a: K, b: K): number {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
  }

  private searchNode(
    node: BTreeNode<K, V> | null,
    key: K,
    compare: (a: K, b: K) => number
  ): V | undefined {
    if (!node) return undefined;
    let i = 0;
    while (i < node.keys.length && compare(key, node.keys[i]) > 0) i++;
    if (i < node.keys.length && compare(key, node.keys[i]) === 0) return node.values[i];
    if (node.isLeaf) return undefined;
    return this.searchNode(node.children[i], key, compare);
  }

  private rangeNode(
    node: BTreeNode<K, V> | null,
    min: K,
    max: K,
    compare: (a: K, b: K) => number,
    out: { key: K; value: V }[],
    limit: number
  ): void {
    if (!node || out.length >= limit) return;
    for (let i = 0; i < node.keys.length && out.length < limit; i++) {
      if (!node.isLeaf) this.rangeNode(node.children[i], min, max, compare, out, limit);
      const k = node.keys[i];
      if (compare(k, min) >= 0 && compare(k, max) <= 0) {
        out.push({ key: k, value: node.values[i] });
      }
    }
    if (!node.isLeaf && out.length < limit) {
      this.rangeNode(node.children[node.keys.length], min, max, compare, out, limit);
    }
  }

  private insertNonFull(node: BTreeNode<K, V>, key: K, value: V): void {
    const cmp = this.compareDefault;
    let i = node.keys.length - 1;
    if (node.isLeaf) {
      while (i >= 0 && cmp(key, node.keys[i]) < 0) i--;
      node.keys.splice(i + 1, 0, key);
      node.values.splice(i + 1, 0, value);
      node.count++;
      return;
    }
    while (i >= 0 && cmp(key, node.keys[i]) < 0) i--;
    i++;
    if (node.children[i].keys.length === 2 * this.order - 1) {
      this.splitChild(node, i);
      if (cmp(key, node.keys[i]) > 0) i++;
    }
    this.insertNonFull(node.children[i], key, value);
    node.count++;
  }

  private splitChild(parent: BTreeNode<K, V>, index: number): void {
    const full = parent.children[index];
    const half = this.order - 1;
    const sibling = new BTreeNode<K, V>(full.isLeaf, this.order);
    sibling.keys = full.keys.splice(half + 1);
    sibling.values = full.values.splice(half + 1);
    sibling.count = sibling.keys.length;
    if (!full.isLeaf) {
      sibling.children = full.children.splice(half + 1);
    }
    const midKey = full.keys.pop()!;
    const midVal = full.values.pop()!;
    full.count = full.keys.length;
    parent.keys.splice(index, 0, midKey);
    parent.values.splice(index, 0, midVal);
    parent.children.splice(index + 1, 0, sibling);
  }
}

class BTreeNode<K, V> {
  count = 0;
  keys: K[] = [];
  values: V[] = [];
  children: BTreeNode<K, V>[] = [];
  constructor(readonly isLeaf: boolean, readonly order: number) {}
}

export function compareStrings(a: string, b: string): number {
  return a.localeCompare(b);
}

export function compareNumbers(a: number, b: number): number {
  return a - b;
}

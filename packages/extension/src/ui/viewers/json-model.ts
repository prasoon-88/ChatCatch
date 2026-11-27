/** A JSON document flattened into lines, so it can be collapsed, searched and drawn quickly. */
export interface JsonLine {
  /** Index of this line; also its id. */
  index: number;
  depth: number;
  /** Key or array index shown before the value; null for the root. */
  key: string | null;
  /** JSONPath-style path, e.g. $.items[0].price */
  path: string;
  kind: 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';
  /** Preview text for leaves; summary ("{3}" / "[12]") for containers. */
  text: string;
  /** Index of the line after this container's last descendant. Equals index + 1 for leaves. */
  end: number;
  parent: number | null;
  value: unknown;
}

const IDENT = /^[A-Za-z_$][\w$]*$/;
const childPath = (path: string, key: string | number) =>
  typeof key === 'number' ? `${path}[${key}]` : IDENT.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`;

export function flattenJson(value: unknown): JsonLine[] {
  const lines: JsonLine[] = [];
  const walk = (node: unknown, key: string | null, path: string, depth: number, parent: number | null) => {
    const index = lines.length;
    const line: JsonLine = { index, depth, key, path, kind: 'null', text: 'null', end: index + 1, parent, value: node };
    lines.push(line);
    if (Array.isArray(node)) {
      line.kind = 'array';
      line.text = `[${node.length}]`;
      node.forEach((child, i) => walk(child, String(i), childPath(path, i), depth + 1, index));
    } else if (node !== null && typeof node === 'object') {
      const entries = Object.entries(node as Record<string, unknown>);
      line.kind = 'object';
      line.text = `{${entries.length}}`;
      for (const [k, child] of entries) walk(child, k, childPath(path, k), depth + 1, index);
    } else if (typeof node === 'string') {
      line.kind = 'string';
      line.text = JSON.stringify(node);
    } else if (typeof node === 'number' || typeof node === 'boolean') {
      line.kind = typeof node as 'number' | 'boolean';
      line.text = String(node);
    }
    line.end = lines.length;
  };
  walk(value, null, '$', 0, null);
  return lines;
}

/** Lines to draw: a collapsed container hides its descendants. */
export function visibleLines(lines: readonly JsonLine[], expanded: ReadonlySet<number>): JsonLine[] {
  const out: JsonLine[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    out.push(line);
    const container = line.kind === 'object' || line.kind === 'array';
    i = container && !expanded.has(i) ? line.end : i + 1;
  }
  return out;
}

/** Lines whose key or value text contains the query (case-insensitive). */
export function searchLines(lines: readonly JsonLine[], query: string): number[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return lines
    .filter((l) => (l.key ?? '').toLowerCase().includes(q) || (l.kind !== 'object' && l.kind !== 'array' && l.text.toLowerCase().includes(q)))
    .map((l) => l.index);
}

/** Containers to open so the given lines are visible. */
export function ancestorsOf(lines: readonly JsonLine[], indices: readonly number[]): Set<number> {
  const open = new Set<number>();
  for (const index of indices) {
    let parent = lines[index]?.parent ?? null;
    while (parent !== null && !open.has(parent)) {
      open.add(parent);
      parent = lines[parent]?.parent ?? null;
    }
  }
  return open;
}

/** Starting state: root and first level open, so the shape is visible without a flood of lines. */
export function initialExpanded(lines: readonly JsonLine[], maxLines = 400): Set<number> {
  const open = new Set<number>();
  for (const line of lines) {
    if ((line.kind === 'object' || line.kind === 'array') && line.depth <= 1) open.add(line.index);
    if (visibleLines(lines, open).length > maxLines) {
      open.delete(line.index);
      break;
    }
  }
  return open;
}

import { UI_TEXT } from '@netsift/constants';
import { useMemo, useState } from 'preact/hooks';
import { ancestorsOf, flattenJson, initialExpanded, searchLines, visibleLines, type JsonLine } from './json-model.ts';

const MAX_DRAWN = 5_000;

export function JsonView({ value }: { value: unknown }) {
  const lines = useMemo(() => flattenJson(value), [value]);
  const [expanded, setExpanded] = useState(() => initialExpanded(lines));
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const hits = useMemo(() => searchLines(lines, query), [lines, query]);
  const hitSet = useMemo(() => new Set(hits), [hits]);
  const open = useMemo(() => (hits.length ? new Set([...expanded, ...ancestorsOf(lines, hits)]) : expanded), [expanded, hits, lines]);
  const shown = useMemo(() => visibleLines(lines, open), [lines, open]);

  const toggle = (line: JsonLine) => {
    const next = new Set(expanded);
    if (next.has(line.index)) next.delete(line.index);
    else next.add(line.index);
    setExpanded(next);
  };
  const copy = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  };
  const current = selected !== null ? lines[selected] : undefined;

  return (
    <div>
      <div class="vbar">
        <input
          class="search"
          type="search"
          placeholder={UI_TEXT.searchKeysValues}
          aria-label={UI_TEXT.searchKeysValues}
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
        />
        {query && <span class="cnt">{UI_TEXT.matchCount(Math.min(hits.length, 1), hits.length)}</span>}
        <button class="btn" type="button" onClick={() => setExpanded(new Set(lines.filter((l) => l.end > l.index + 1).map((l) => l.index)))}>
          {UI_TEXT.expandAll}
        </button>
        <button class="btn" type="button" disabled={!current} onClick={() => current && void copy('path', current.path)}>
          {copied === 'path' ? '✓' : UI_TEXT.copyPath}
        </button>
        <button
          class="btn"
          type="button"
          disabled={!current}
          onClick={() => current && void copy('value', typeof current.value === 'string' ? current.value : JSON.stringify(current.value, null, 2))}
        >
          {copied === 'value' ? '✓' : UI_TEXT.copyValue}
        </button>
      </div>
      {current && <div class="meta mono">{current.path}</div>}
      <div class="tree" role="tree">
        {shown.slice(0, MAX_DRAWN).map((line) => {
          const container = line.kind === 'object' || line.kind === 'array';
          return (
            <div
              key={line.index}
              class={`ln${hitSet.has(line.index) ? ' hit' : ''}`}
              role="treeitem"
              aria-level={line.depth + 1}
              aria-expanded={container ? open.has(line.index) : undefined}
              aria-selected={selected === line.index}
              onClick={() => setSelected(line.index)}
              style={{ paddingLeft: `${line.depth * 14}px` }}
            >
              {container ? (
                <button class="tw" type="button" aria-label={line.path} onClick={(e) => (e.stopPropagation(), toggle(line))}>
                  {open.has(line.index) ? '▾' : '▸'}
                </button>
              ) : (
                <span class="tw" />
              )}
              {line.key !== null && (
                <>
                  <span class="k">{/^\d+$/.test(line.key) ? line.key : `"${line.key}"`}</span>
                  <span class="p">:</span>
                </>
              )}
              <span class={line.kind === 'string' ? 's' : line.kind === 'number' ? 'n' : 'p'}>{line.text}</span>
            </div>
          );
        })}
        {shown.length > MAX_DRAWN && (
          <div class="meta">{UI_TEXT.moreItems(MAX_DRAWN + 1, shown.length, shown.length - MAX_DRAWN)}</div>
        )}
      </div>
    </div>
  );
}

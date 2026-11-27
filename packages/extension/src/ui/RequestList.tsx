import { UI_TEXT } from '@netsift/constants';
import type { NetworkRequest } from '@netsift/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import { displayUrl, formatBytes, formatDuration } from './format.ts';
import { px } from './theme.ts';

const OVERSCAN = 10;

interface ListProps {
  requests: readonly NetworkRequest[];
  selectedId: string | null;
  onSelect(id: string): void;
  rowHeight: string;
  /** Keep the newest request in view while the user is at the bottom. */
  follow: boolean;
}


/** A virtualized list: only rows in view are drawn, so 10,000 requests scroll smoothly. */
export function RequestList({ requests, selectedId, onSelect, rowHeight, follow }: ListProps) {
  const height = px(rowHeight);
  const scroller = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, height: 600 });
  const atBottom = useRef(true);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setView({ top: el.scrollTop, height: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (el && follow && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [requests.length, follow]);

  const index = requests.findIndex((r) => r.id === selectedId);
  const move = (delta: number) => {
    if (requests.length === 0) return;
    const next = Math.max(0, Math.min(requests.length - 1, (index === -1 ? (delta > 0 ? -1 : requests.length) : index) + delta));
    onSelect(requests[next]!.id);
    const el = scroller.current;
    if (el) {
      const top = next * height;
      if (top < el.scrollTop) el.scrollTop = top;
      else if (top + height > el.scrollTop + el.clientHeight) el.scrollTop = top + height - el.clientHeight;
    }
  };

  const first = Math.max(0, Math.floor(view.top / height) - OVERSCAN);
  const last = Math.min(requests.length, Math.ceil((view.top + view.height) / height) + OVERSCAN);

  return (
    <div class="list">
      <div class="lh" aria-hidden="true">
        <span>{UI_TEXT.columnStatus}</span>
        <span>{UI_TEXT.columnMethod}</span>
        <span>{UI_TEXT.columnName}</span>
        <span>{UI_TEXT.columnType}</span>
        <span class="num">{UI_TEXT.columnSize}</span>
        <span class="num">{UI_TEXT.columnTime}</span>
      </div>
      <div
        ref={scroller}
        class="scroller"
        role="listbox"
        tabIndex={0}
        aria-label={UI_TEXT.columnName}
        aria-activedescendant={selectedId ? `req-${selectedId}` : undefined}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollTop + el.clientHeight >= el.scrollHeight - height;
          setView({ top: el.scrollTop, height: el.clientHeight });
        }}
        onKeyDown={(e) => {
          const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, Home: -requests.length, End: requests.length };
          const step = steps[e.key];
          if (step === undefined) return;
          e.preventDefault();
          move(step);
        }}
      >
        <div style={{ height: `${requests.length * height}px` }} />
        {requests.slice(first, last).map((r, i) => {
          const at = first + i;
          const statusClass = r.state === 'failed' || r.status >= 500 ? 'bad' : r.status >= 400 ? 'warnc' : undefined;
          return (
            <div
              key={r.id}
              id={`req-${r.id}`}
              class={`row${at % 2 ? ' odd' : ''}`}
              role="option"
              aria-selected={r.id === selectedId}
              style={{ top: `${at * height}px` }}
              onClick={() => onSelect(r.id)}
            >
              <span class={statusClass}>{r.state === 'failed' ? '✕' : r.status || '…'}</span>
              <span class="mono">{r.method}</span>
              <span class="nm" title={r.url}>
                {displayUrl(r.path) || '/'} <span class="host">{r.host}</span>
              </span>
              <span class="ty">{r.state === 'streaming' ? `${r.kind} ●` : r.kind}</span>
              <span class="num">{formatBytes(r.responseBody?.size ?? null)}</span>
              <span class="num">{formatDuration(r.durationMs)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

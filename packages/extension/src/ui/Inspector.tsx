import { LAYOUT, UI_TEXT } from '@netsift/constants';
import {
  compileFilter,
  createRegistry,
  DEFAULT_FILTER_FIELDS,
  filterRequests,
  type NetworkRequest,
  type StoredBody,
} from '@netsift/core';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { RecorderErrorEntry } from '../messages.ts';
import { Detail } from './Detail.tsx';
import { formatBytes } from './format.ts';
import { RequestList } from './RequestList.tsx';

const FIELDS = createRegistry(DEFAULT_FILTER_FIELDS);

type Quick = 'all' | 'fetch' | 'graphql' | 'streams' | 'websocket' | 'images' | 'errors';
const QUICK: { id: Quick; label: string; test(r: NetworkRequest): boolean }[] = [
  { id: 'all', label: UI_TEXT.quickAll, test: () => true },
  { id: 'fetch', label: UI_TEXT.quickFetch, test: (r) => r.resourceType === 'fetch' || r.resourceType === 'xhr' },
  { id: 'graphql', label: UI_TEXT.quickGraphql, test: (r) => r.kind === 'graphql' },
  { id: 'streams', label: UI_TEXT.quickStreams, test: (r) => r.kind === 'stream' },
  { id: 'websocket', label: UI_TEXT.quickWebSocket, test: (r) => r.kind === 'websocket' },
  { id: 'images', label: UI_TEXT.quickImages, test: (r) => r.kind === 'image' },
  { id: 'errors', label: UI_TEXT.quickErrors, test: (r) => r.state === 'failed' || r.status >= 400 },
];

interface InspectorProps {
  requests: readonly NetworkRequest[];
  errors: readonly RecorderErrorEntry[];
  capturing: boolean;
  canPause: boolean;
  onPauseToggle(): void;
  onClear(): void;
  loadBody(key: string): Promise<StoredBody | undefined>;
  empty: string;
}

const Icon = {
  rec: (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="5" fill="currentColor" />
    </svg>
  ),
  paused: (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <rect x="2" y="2" width="3" height="8" fill="currentColor" />
      <rect x="7" y="2" width="3" height="8" fill="currentColor" />
    </svg>
  ),
  clear: (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <path d="M3.8 12.2l8.4-8.4" />
    </svg>
  ),
  filter: (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" style={{ color: 'var(--muted)', flex: 'none' }}>
      <path d="M2 3h12l-4.5 5.5V13l-3 1V8.5z" />
    </svg>
  ),
  lock: (
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" />
    </svg>
  ),
};

/** The inspector body shared by the floating window and the DevTools panel. */
export function Inspector(props: InspectorProps) {
  const { requests, errors } = props;
  const [text, setText] = useState('');
  const [quick, setQuick] = useState<Quick>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const filterInput = useRef<HTMLInputElement>(null);

  const compiled = useMemo(() => compileFilter(text, FIELDS), [text]);
  const shown = useMemo(() => {
    const quickTest = QUICK.find((q) => q.id === quick)!.test;
    const base = quick === 'all' ? requests : requests.filter(quickTest);
    return compiled.ok ? filterRequests(base, compiled.value) : base;
  }, [requests, quick, compiled]);
  const selected = shown.find((r) => r.id === selectedId) ?? null;
  const total = requests.reduce((sum, r) => sum + (r.responseBody?.size ?? 0), 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement;
      if (e.key === '/' && !typing) {
        e.preventDefault();
        filterInput.current?.focus();
      } else if (e.key === 'Escape') {
        if (typing) (e.target as HTMLElement).blur();
        setSelectedId(null);
        setShowErrors(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <div class="tb">
        {props.canPause && (
          <button
            class={`ib${props.capturing ? ' rec' : ''}`}
            type="button"
            aria-label={props.capturing ? UI_TEXT.pauseCapture : UI_TEXT.resumeCapture}
            title={props.capturing ? UI_TEXT.pauseCapture : UI_TEXT.resumeCapture}
            onClick={props.onPauseToggle}
          >
            {props.capturing ? Icon.rec : Icon.paused}
          </button>
        )}
        <button class="ib" type="button" aria-label={UI_TEXT.clearLabel} title={UI_TEXT.clearLabel} onClick={props.onClear}>
          {Icon.clear}
        </button>
        <div class="sep" />
        <label class={`fbar${compiled.ok ? '' : ' invalid'}`}>
          {Icon.filter}
          <input
            ref={filterInput}
            type="text"
            spellcheck={false}
            aria-label={UI_TEXT.filterLabel}
            aria-invalid={!compiled.ok}
            placeholder={UI_TEXT.filterPlaceholder}
            value={text}
            onInput={(e) => setText((e.target as HTMLInputElement).value)}
          />
        </label>
        <div class="sep" />
        <span class="cnt" aria-live="polite">
          {shown.length === requests.length ? UI_TEXT.requestCount(requests.length) : UI_TEXT.filteredCount(shown.length, requests.length)}
        </span>
      </div>
      {!compiled.ok && (
        <div class="ferr" role="alert">
          {compiled.error.map((e) => e.message).join(' · ')}
        </div>
      )}
      <div class="qt" role="group" aria-label={UI_TEXT.quickFilters}>
        {QUICK.map((q) => (
          <button key={q.id} class="q" type="button" aria-pressed={quick === q.id} onClick={() => setQuick(q.id)}>
            {q.label}
          </button>
        ))}
      </div>
      <div class="split">
        {requests.length === 0 ? (
          <div class="empty">
            <p>{props.empty}</p>
          </div>
        ) : shown.length === 0 ? (
          <div class="empty">
            <p>{UI_TEXT.noMatches}</p>
          </div>
        ) : (
          <RequestList requests={shown} selectedId={selected?.id ?? null} onSelect={setSelectedId} rowHeight={LAYOUT.rowHeight} follow={!selected} />
        )}
        {selected ? (
          <Detail request={selected} loadBody={props.loadBody} />
        ) : (
          requests.length > 0 && <div class="detail empty-detail">{UI_TEXT.selectRequest}</div>
        )}
      </div>
      <div class="sb">
        <span>{UI_TEXT.requestCount(requests.length)}</span>
        <span>{UI_TEXT.transferred(formatBytes(total))}</span>
        {errors.length > 0 && (
          <button type="button" aria-expanded={showErrors} onClick={() => setShowErrors(!showErrors)}>
            {UI_TEXT.captureErrors(errors.length)}
          </button>
        )}
        <span class="spacer" />
        <span style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {Icon.lock}
          {UI_TEXT.secretsMaskedStatus}
        </span>
      </div>
      {showErrors && (
        <div class="errlist" role="dialog" aria-label={UI_TEXT.captureErrorsTitle}>
          <div class="lbl">{UI_TEXT.captureErrorsTitle}</div>
          <ul>
            {errors
              .slice()
              .reverse()
              .map((e, i) => (
                <li key={i}>
                  <span class="muted">{new Date(e.at).toLocaleTimeString()}</span> {e.message}
                  {e.url && <div class="mono muted">{e.url}</div>}
                </li>
              ))}
          </ul>
        </div>
      )}
    </>
  );
}

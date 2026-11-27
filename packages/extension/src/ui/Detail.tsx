import { UI_TEXT } from '@netsift/constants';
import type { BodyRef, NetworkRequest, StoredBody } from '@netsift/core';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { displayUrl, formatBytes, formatDuration } from './format.ts';
import { useAsync } from './hooks.ts';
import { EventsView } from './viewers/EventsView.tsx';
import { HeadersView } from './viewers/HeadersView.tsx';
import { JsonView } from './viewers/JsonView.tsx';
import { MessagesView } from './viewers/MessagesView.tsx';
import { tabsFor, type TabId } from './viewers/registry.ts';

const RAW_LIMIT = 200_000;

interface DetailProps {
  request: NetworkRequest;
  loadBody(key: string): Promise<StoredBody | undefined>;
}

function useBody(ref: BodyRef | null, loadBody: DetailProps['loadBody'], version: unknown) {
  return useAsync(async () => (ref ? ((await loadBody(ref.key)) ?? null) : null), `${ref?.key ?? ''}:${String(version)}`);
}

export function Detail({ request, loadBody }: DetailProps) {
  const tabs = useMemo(() => tabsFor(request), [request]);
  const [tab, setTab] = useState<TabId>(tabs[0]!.id);
  // A new request opens on its best viewer; a stream that grows keeps the tab the user picked.
  useEffect(() => setTab(tabs[0]!.id), [request.id]);
  // Re-read the body whenever the record changes (a stream that grew).
  const response = useBody(request.responseBody, loadBody, request.responseBody?.size);
  const requestBody = useBody(request.requestBody, loadBody, request.requestBody?.size);
  const active = tabs.some((t) => t.id === tab) ? tab : tabs[0]!.id;

  const status =
    request.state === 'failed' ? (
      <span class="bad">{UI_TEXT.failedRequest}: {request.statusText}</span>
    ) : (
      <span class={request.status >= 400 ? 'bad' : undefined}>{`${request.status} ${request.statusText}`.trim()}</span>
    );

  return (
    <section class="detail" aria-label={request.url}>
      <div class="dh">
        <div class="url" title={request.url}>
          <b>{request.method}</b> {displayUrl(request.url)}
        </div>
        <div class="meta">
          {status}
          {request.responseBody && <> · {request.responseBody.mimeType}</>}
          {request.responseBody && <> · {formatBytes(request.responseBody.size)}</>}
          {' · '}
          {formatDuration(request.durationMs)}
          {request.state === 'streaming' && (
            <>
              {' · '}
              <span class="pulse">{UI_TEXT.streamingNow}</span>
            </>
          )}
          {request.maskedCount > 0 && <> · {UI_TEXT.secretsMasked(request.maskedCount)}</>}
        </div>
      </div>
      <div class="tabs" role="tablist">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            class="tab"
            role="tab"
            type="button"
            aria-selected={active === t.id}
            title={`${i + 1}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div class="body" role="tabpanel">
        {active === 'headers' ? (
          <HeadersView request={request} />
        ) : active === 'request' ? (
          <BodyView state={requestBody} as="auto" />
        ) : (
          <BodyView state={response} as={active} />
        )}
      </div>
    </section>
  );
}

function BodyView({
  state,
  as,
}: {
  state: { value: StoredBody | null | undefined; error: string | null; loading: boolean };
  as: TabId | 'auto';
}) {
  if (state.error) return <p class="error-text">{UI_TEXT.somethingWentWrong(state.error)}</p>;
  const body = state.value;
  if (body === undefined) return null;
  if (body === null) return <p class="meta">{UI_TEXT.noBody}</p>;
  const kind = as === 'auto' ? (/json/i.test(body.mimeType) ? 'json' : 'raw') : as;
  if (kind === 'json' && body.encoding === 'text') {
    try {
      return <JsonView value={JSON.parse(body.content)} />;
    } catch {
      // Not valid JSON despite its type: show it as text below.
    }
  }
  if (kind === 'events' && body.encoding === 'text') return <EventsView text={body.content} mimeType={body.mimeType} />;
  if (kind === 'messages' && body.encoding === 'text') return <MessagesView text={body.content} />;
  if (kind === 'preview' && body.encoding === 'base64') {
    return <img alt="" src={`data:${body.mimeType};base64,${body.content}`} style={{ maxWidth: '100%' }} />;
  }
  const text = body.content;
  return (
    <>
      {body.encoding === 'base64' && <p class="meta">{UI_TEXT.binaryBody(formatBytes(Math.floor((text.length * 3) / 4)))}</p>}
      {text.length > RAW_LIMIT && <p class="meta">{UI_TEXT.bodyTruncatedView(formatBytes(RAW_LIMIT), formatBytes(text.length))}</p>}
      <pre class="code">{text.length > RAW_LIMIT ? text.slice(0, RAW_LIMIT) : text}</pre>
    </>
  );
}

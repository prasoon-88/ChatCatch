import { UI_TEXT } from '@netsift/constants';
import type { Header, NetworkRequest } from '@netsift/core';
import { formatDuration } from '../format.ts';

function Pairs({ pairs }: { pairs: readonly Header[] }) {
  if (pairs.length === 0) return <p class="meta">{UI_TEXT.noHeaders}</p>;
  return (
    <dl class="kv">
      {pairs.map((h, i) => (
        <>
          <dt key={`k${i}`}>{h.name}</dt>
          <dd key={`v${i}`}>{h.value}</dd>
        </>
      ))}
    </dl>
  );
}

export function HeadersView({ request }: { request: NetworkRequest }) {
  const general: Header[] = [
    { name: UI_TEXT.fieldUrl, value: request.url },
    { name: UI_TEXT.fieldMethod, value: request.method },
    { name: UI_TEXT.fieldStatus, value: `${request.status} ${request.statusText}`.trim() },
    ...(request.httpVersion ? [{ name: UI_TEXT.fieldProtocol, value: request.httpVersion }] : []),
    { name: UI_TEXT.fieldStarted, value: new Date(request.startedAt).toISOString() },
    { name: UI_TEXT.fieldDuration, value: formatDuration(request.durationMs) },
  ];
  return (
    <div>
      <div class="lbl">{UI_TEXT.generalTitle}</div>
      <Pairs pairs={general} />
      <div class="lbl">{UI_TEXT.responseHeadersTitle}</div>
      <Pairs pairs={request.responseHeaders} />
      <div class="lbl">{UI_TEXT.requestHeadersTitle}</div>
      <Pairs pairs={request.requestHeaders} />
    </div>
  );
}

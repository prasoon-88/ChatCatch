import { UI_TEXT } from '@netsift/constants';
import { useMemo, useState } from 'preact/hooks';
import { formatDuration } from '../format.ts';
import { parseSocketLog, prettyJson } from './sse-model.ts';

export function MessagesView({ text }: { text: string }) {
  const { messages, dropped } = useMemo(() => parseSocketLog(text), [text]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const shown = messages.filter((m) => !query || (m.text ?? '').toLowerCase().includes(query.toLowerCase()));
  const current = selected !== null ? messages[selected] : undefined;
  const preview = (m: (typeof messages)[number]) =>
    m.text ?? (m.base64 !== null ? UI_TEXT.socketBinary(Math.floor((m.base64.length * 3) / 4)) : UI_TEXT.socketBinary(m.binary ?? 0));

  return (
    <div>
      <div class="vbar">
        <input class="search" type="search" placeholder={UI_TEXT.searchEventData} aria-label={UI_TEXT.searchEventData} value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
        <span class="cnt">{UI_TEXT.socketMessages(messages.length)}</span>
      </div>
      {dropped > 0 && <p class="meta">{UI_TEXT.socketDropped(dropped)}</p>}
      <table class="etable">
        <tbody>
          {shown.map((m) => (
            <tr key={m.index} aria-selected={selected === m.index} onClick={() => setSelected(m.index)}>
              <td class={m.direction === 'out' ? 'dir-out' : 'dir-in'} title={m.direction === 'out' ? UI_TEXT.socketOut : UI_TEXT.socketIn}>
                {m.direction === 'out' ? '↑' : '↓'}
              </td>
              <td class="muted">+{formatDuration(m.t)}</td>
              <td>{preview(m)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {current && (
        <>
          <div class="lbl">{current.direction === 'out' ? UI_TEXT.socketOut : UI_TEXT.socketIn} <span class="aside">+{formatDuration(current.t)}</span></div>
          <pre class="code">{current.text !== null ? prettyJson(current.text) : (current.base64 ?? preview(current))}</pre>
        </>
      )}
    </div>
  );
}

import { UI_TEXT } from '@netsift/constants';
import { useMemo, useState } from 'preact/hooks';
import { parseEventStream, prettyJson } from './sse-model.ts';

export function EventsView({ text, mimeType }: { text: string; mimeType: string }) {
  const events = useMemo(() => parseEventStream(text, mimeType), [text, mimeType]);
  const types = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of events) counts.set(e.type, (counts.get(e.type) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [events]);
  const [type, setType] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const shown = events.filter((e) => (type === null || e.type === type) && (!query || e.data.toLowerCase().includes(query.toLowerCase())));
  const current = selected !== null ? events[selected] : undefined;

  return (
    <div>
      <div class="vbar">
        <input class="search" type="search" placeholder={UI_TEXT.searchEventData} aria-label={UI_TEXT.searchEventData} value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
        <div class="chips" role="group">
          <button class="chip" type="button" aria-pressed={type === null} onClick={() => setType(null)}>
            {UI_TEXT.quickAll} {events.length}
          </button>
          {types.map(([name, count]) => (
            <button key={name} class="chip" type="button" aria-pressed={type === name} onClick={() => setType(name)}>
              {name} {count}
            </button>
          ))}
        </div>
      </div>
      <table class="etable">
        <thead>
          <tr><th>#</th><th>{UI_TEXT.tabEvents}</th><th>{UI_TEXT.columnData}</th></tr>
        </thead>
        <tbody>
          {shown.map((event) => (
            <tr key={event.index} aria-selected={selected === event.index} onClick={() => setSelected(event.index)}>
              <td class="muted">{event.index + 1}</td>
              <td>{event.type}</td>
              <td>{event.data || <span class="muted">{UI_TEXT.emptyEventData}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {current && (
        <>
          <div class="lbl">
            #{current.index + 1} <span class="aside">{current.type}{current.id ? ` · id ${current.id}` : ''}</span>
          </div>
          <pre class="code">{prettyJson(current.data) || UI_TEXT.emptyEventData}</pre>
        </>
      )}
    </div>
  );
}

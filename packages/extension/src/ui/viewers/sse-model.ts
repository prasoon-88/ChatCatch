export interface StreamEvent {
  index: number;
  type: string;
  id: string | null;
  data: string;
}

/** Parses text/event-stream text (and newline-delimited JSON) into events. */
export function parseEventStream(text: string, mimeType: string): StreamEvent[] {
  if (/x-ndjson/i.test(mimeType)) {
    return text
      .split('\n')
      .filter((line) => line.trim())
      .map((data, index) => ({ index, type: 'message', id: null, data }));
  }
  const events: StreamEvent[] = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    if (!block.trim()) continue;
    let type = 'message';
    let id: string | null = null;
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith(':')) continue;
      const colon = line.indexOf(':');
      const field = colon === -1 ? line : line.slice(0, colon);
      const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
      if (field === 'event') type = value;
      else if (field === 'id') id = value;
      else if (field === 'data') data.push(value);
    }
    if (data.length === 0 && type === 'message') continue;
    events.push({ index: events.length, type, id, data: data.join('\n') });
  }
  return events;
}

export interface SocketMessage {
  index: number;
  direction: 'out' | 'in';
  t: number;
  text: string | null;
  base64: string | null;
  binary: number | null;
}

/** Parses the extension's WebSocket log: one JSON object per line, optional first line {dropped}. */
export function parseSocketLog(text: string): { messages: SocketMessage[]; dropped: number } {
  let dropped = 0;
  const messages: SocketMessage[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const entry = JSON.parse(line) as { d?: 'out' | 'in'; t?: number; text?: string; base64?: string; binary?: number; dropped?: number };
    if (entry.dropped !== undefined) {
      dropped = entry.dropped;
      continue;
    }
    messages.push({
      index: messages.length,
      direction: entry.d === 'out' ? 'out' : 'in',
      t: entry.t ?? 0,
      text: entry.text ?? null,
      base64: entry.base64 ?? null,
      binary: entry.binary ?? null,
    });
  }
  return { messages, dropped };
}

/** Pretty-prints JSON text; returns the input unchanged when it is not JSON. */
export function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

import { describe, expect, it } from 'vitest';
import { ancestorsOf, flattenJson, initialExpanded, searchLines, visibleLines } from '../src/ui/viewers/json-model.ts';
import { parseEventStream, parseSocketLog, prettyJson } from '../src/ui/viewers/sse-model.ts';

describe('JSON viewer model', () => {
  const doc = { items: [{ sku: 'A1', price: 12.5 }], 'odd key': null, ok: true };
  const lines = flattenJson(doc);

  it('flattens with paths a developer can paste', () => {
    expect(lines.map((l) => l.path)).toEqual([
      '$',
      '$.items',
      '$.items[0]',
      '$.items[0].sku',
      '$.items[0].price',
      '$["odd key"]',
      '$.ok',
    ]);
    expect(lines[0]).toMatchObject({ kind: 'object', text: '{3}', end: 7 });
    expect(lines[3]).toMatchObject({ kind: 'string', text: '"A1"' });
  });

  it('hides the children of collapsed containers', () => {
    expect(visibleLines(lines, new Set([0])).map((l) => l.path)).toEqual(['$', '$.items', '$["odd key"]', '$.ok']);
    expect(visibleLines(lines, new Set([0, 1, 2]))).toHaveLength(7);
  });

  it('finds keys and values and opens their ancestors', () => {
    const hits = searchLines(lines, 'a1');
    expect(hits).toEqual([3]);
    expect([...ancestorsOf(lines, hits)].sort()).toEqual([0, 1, 2]);
    expect(searchLines(lines, '  ')).toEqual([]);
  });

  it('opens the first two levels by default but stays small', () => {
    expect([...initialExpanded(lines)].sort()).toEqual([0, 1]);
    const big = flattenJson({ list: Array.from({ length: 1000 }, (_, i) => ({ i })) });
    expect(visibleLines(big, initialExpanded(big, 400)).length).toBeLessThanOrEqual(400);
  });
});

describe('stream models', () => {
  it('parses server-sent events with types, ids, multi-line data and comments', () => {
    const text = ': keep-alive\n\nevent: order.updated\nid: 3\ndata: {"a":1}\n\ndata: line one\ndata: line two\n\n';
    expect(parseEventStream(text, 'text/event-stream')).toEqual([
      { index: 0, type: 'order.updated', id: '3', data: '{"a":1}' },
      { index: 1, type: 'message', id: null, data: 'line one\nline two' },
    ]);
  });

  it('parses newline-delimited JSON as one event per line', () => {
    expect(parseEventStream('{"a":1}\n{"a":2}\n', 'application/x-ndjson')).toHaveLength(2);
  });

  it('reads the WebSocket log, including dropped counts and binary frames', () => {
    const log = '{"dropped":4}\n{"d":"out","t":1,"text":"hi"}\n{"d":"in","t":9,"base64":"AAE="}\n{"d":"in","t":10,"binary":12}';
    const { messages, dropped } = parseSocketLog(log);
    expect(dropped).toBe(4);
    expect(messages.map((m) => [m.direction, m.text, m.base64, m.binary])).toEqual([
      ['out', 'hi', null, null],
      ['in', null, 'AAE=', null],
      ['in', null, null, 12],
    ]);
  });

  it('pretty-prints JSON and leaves other text alone', () => {
    expect(prettyJson('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(prettyJson('not json')).toBe('not json');
  });
});

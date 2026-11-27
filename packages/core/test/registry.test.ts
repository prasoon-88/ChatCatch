import { describe, expect, it } from 'vitest';
import { createRegistry } from '../src/index.ts';

describe('createRegistry', () => {
  it('looks plug-ins up by id and keeps their order', () => {
    const registry = createRegistry([{ id: 'a' }, { id: 'b' }]);
    expect(registry.items.map((i) => i.id)).toEqual(['a', 'b']);
    expect(registry.get('b')).toEqual({ id: 'b' });
    expect(registry.has('c')).toBe(false);
  });

  it('refuses duplicate ids', () => {
    expect(() => createRegistry([{ id: 'a' }, { id: 'a' }])).toThrow(/Duplicate plug-in id "a"/);
  });
});

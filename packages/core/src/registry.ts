/** Anything that can be registered: plug-ins are identified by a unique id. */
export interface Identified {
  readonly id: string;
}

export interface Registry<T extends Identified> {
  /** Plug-ins in registration order, which is also their priority order. */
  readonly items: readonly T[];
  get(id: string): T | undefined;
  has(id: string): boolean;
}

/**
 * Creates an immutable registry. Every plug-in kind (capture sources, classifiers,
 * filter fields, viewers, exporters) uses this, so adding one is a single line.
 * Throws on duplicate ids because that is a programming error caught by tests.
 */
export function createRegistry<T extends Identified>(items: readonly T[]): Registry<T> {
  const byId = new Map<string, T>();
  for (const item of items) {
    if (byId.has(item.id)) {
      throw new Error(`Duplicate plug-in id "${item.id}".`);
    }
    byId.set(item.id, item);
  }
  return {
    items,
    get: (id) => byId.get(id),
    has: (id) => byId.has(id),
  };
}

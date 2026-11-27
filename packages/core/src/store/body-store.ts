import type { BodyEncoding } from '../request/network-request.ts';

export interface StoredBody {
  mimeType: string;
  encoding: BodyEncoding;
  content: string;
}

/**
 * Where body text lives. The panel uses IndexedDB so large bodies stay out of memory;
 * tests and the CLI use the in-memory store. Bodies are always masked before they arrive.
 */
export interface BodyStore {
  put(key: string, body: StoredBody): Promise<void>;
  get(key: string): Promise<StoredBody | undefined>;
  delete(keys: readonly string[]): Promise<void>;
  clear(): Promise<void>;
}

export function createMemoryBodyStore(): BodyStore {
  const bodies = new Map<string, StoredBody>();
  return {
    put: async (key, body) => {
      bodies.set(key, body);
    },
    get: async (key) => bodies.get(key),
    delete: async (keys) => {
      for (const key of keys) bodies.delete(key);
    },
    clear: async () => bodies.clear(),
  };
}

import type { NetworkRequest } from '../request/network-request.ts';

/**
 * Where records persist between restarts of the extension's background worker.
 * Records are already masked. The extension backs this with IndexedDB; tests use memory.
 */
export interface RecordStore {
  load(): Promise<NetworkRequest[]>;
  put(record: NetworkRequest): Promise<void>;
  delete(ids: readonly string[]): Promise<void>;
  clear(): Promise<void>;
}

export function createMemoryRecordStore(): RecordStore {
  const records = new Map<string, NetworkRequest>();
  return {
    load: async () => [...records.values()].sort((a, b) => a.seq - b.seq),
    put: async (record) => {
      records.set(record.id, record);
    },
    delete: async (ids) => {
      for (const id of ids) records.delete(id);
    },
    clear: async () => records.clear(),
  };
}

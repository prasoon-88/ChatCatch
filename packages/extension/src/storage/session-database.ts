import { UI_TEXT } from '@netsift/constants';
import type { BodyStore, NetworkRequest, RecordStore, StoredBody } from '@netsift/core';

const BODIES = 'bodies';
const RECORDS = 'records';
const VERSION = 1;

export class SessionDatabaseError extends Error {
  constructor(action: string, cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(UI_TEXT.errorStorage(action, detail));
    this.name = 'SessionDatabaseError';
  }
}

function done<T>(request: IDBRequest<T>, action: string): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new SessionDatabaseError(action, request.error));
  });
}

function committed(tx: IDBTransaction, action: string): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new SessionDatabaseError(action, tx.error));
    tx.onabort = () => reject(new SessionDatabaseError(action, tx.error ?? 'transaction aborted'));
  });
}

export interface SessionDatabase {
  bodies: BodyStore;
  records: RecordStore;
  close(): void;
}

/**
 * Records and bodies for the capture session. The background worker writes; the floating
 * window and DevTools panel read bodies directly. Everything is masked before it gets here
 * and stays on this machine.
 */
export async function openSessionDatabase(name: string, factory: IDBFactory = indexedDB): Promise<SessionDatabase> {
  let open: IDBOpenDBRequest;
  try {
    open = factory.open(name, VERSION);
  } catch (cause) {
    throw new SessionDatabaseError('open the database', cause);
  }
  open.onupgradeneeded = () => {
    const db = open.result;
    if (!db.objectStoreNames.contains(BODIES)) db.createObjectStore(BODIES);
    if (!db.objectStoreNames.contains(RECORDS)) db.createObjectStore(RECORDS, { keyPath: 'id' });
  };
  const db = await done(open, 'open the database');

  const write = async (store: string, action: string, run: (s: IDBObjectStore) => void) => {
    const tx = db.transaction(store, 'readwrite');
    run(tx.objectStore(store));
    await committed(tx, action);
  };
  const read = async <T,>(store: string, action: string, run: (s: IDBObjectStore) => IDBRequest<T>) =>
    done(run(db.transaction(store, 'readonly').objectStore(store)), action);

  const bodies: BodyStore = {
    put: (key, body) => write(BODIES, 'save a body', (s) => s.put(body, key)),
    get: (key) => read(BODIES, 'read a body', (s) => s.get(key)) as Promise<StoredBody | undefined>,
    delete: (keys) =>
      write(BODIES, 'delete bodies', (s) => {
        for (const key of keys) s.delete(key);
      }),
    clear: () => write(BODIES, 'clear bodies', (s) => s.clear()),
  };

  const records: RecordStore = {
    load: async () => {
      const all = (await read(RECORDS, 'load requests', (s) => s.getAll())) as NetworkRequest[];
      return all.sort((a, b) => a.seq - b.seq);
    },
    put: (record) => write(RECORDS, 'save a request', (s) => s.put(record)),
    delete: (ids) =>
      write(RECORDS, 'delete requests', (s) => {
        for (const id of ids) s.delete(id);
      }),
    clear: () => write(RECORDS, 'clear requests', (s) => s.clear()),
  };

  return { bodies, records, close: () => db.close() };
}

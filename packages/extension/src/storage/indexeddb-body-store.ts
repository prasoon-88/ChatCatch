import type { BodyStore, StoredBody } from '@promptlens/core';

const STORE = 'bodies';
const VERSION = 1;

export class BodyStoreError extends Error {
  constructor(action: string, cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(`Could not ${action} a request body in local storage (IndexedDB): ${detail}`);
    this.name = 'BodyStoreError';
  }
}

function done<T>(request: IDBRequest<T>, action: string): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new BodyStoreError(action, request.error));
  });
}

function committed(tx: IDBTransaction, action: string): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new BodyStoreError(action, tx.error));
    tx.onabort = () => reject(new BodyStoreError(action, tx.error ?? 'transaction aborted'));
  });
}

/**
 * Opens the body database. Bodies arrive already masked; they stay on this machine
 * and are removed with the request they belong to.
 */
export async function openIndexedDbBodyStore(name: string, factory: IDBFactory = indexedDB): Promise<BodyStore> {
  let open: IDBOpenDBRequest;
  try {
    open = factory.open(name, VERSION);
  } catch (cause) {
    throw new BodyStoreError('open the database for', cause);
  }
  open.onupgradeneeded = () => {
    if (!open.result.objectStoreNames.contains(STORE)) open.result.createObjectStore(STORE);
  };
  const db = await done(open, 'open the database for');

  const write = async (action: string, run: (store: IDBObjectStore) => void) => {
    const tx = db.transaction(STORE, 'readwrite');
    run(tx.objectStore(STORE));
    await committed(tx, action);
  };

  return {
    put: (key, body) => write('save', (store) => store.put(body, key)),
    async get(key) {
      const tx = db.transaction(STORE, 'readonly');
      return (await done(tx.objectStore(STORE).get(key), 'read')) as StoredBody | undefined;
    },
    delete: (keys) =>
      write('delete', (store) => {
        for (const key of keys) store.delete(key);
      }),
    clear: () => write('clear', (store) => store.clear()),
  };
}

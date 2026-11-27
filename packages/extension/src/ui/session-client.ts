import { CAPTURE } from '@netsift/constants';
import type { NetworkRequest, StoredBody } from '@netsift/core';
import type { RecorderErrorEntry, SessionMessage, SiteInfo } from '../messages.ts';
import { openSessionDatabase, type SessionDatabase } from '../storage/session-database.ts';

export interface SessionState {
  connected: boolean;
  records: readonly NetworkRequest[];
  sites: SiteInfo[];
  errors: RecorderErrorEntry[];
}

/**
 * Follows the background worker's session over a port: one snapshot, then every change.
 * Reconnects when the worker restarts. Bodies are read straight from IndexedDB.
 */
export function createSessionClient(onFocusTab: (tabId: number, site: string | null) => void) {
  let state: SessionState = { connected: false, records: [], sites: [], errors: [] };
  const listeners = new Set<() => void>();
  const set = (next: Partial<SessionState>) => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };
  let db: Promise<SessionDatabase> | null = null;

  const apply = (message: SessionMessage) => {
    switch (message.type) {
      case 'snapshot':
        return set({ connected: true, records: message.records, sites: message.sites, errors: message.errors });
      case 'sites':
        return set({ sites: message.sites });
      case 'errors':
        return set({ errors: message.errors });
      case 'focus-tab':
        return onFocusTab(message.tabId, message.site);
      case 'event': {
        const event = message.event;
        if (event.type === 'added') return set({ records: [...state.records, event.request] });
        if (event.type === 'updated') {
          return set({ records: state.records.map((r) => (r.id === event.request.id ? event.request : r)) });
        }
        if (event.type === 'evicted') {
          const gone = new Set(event.ids);
          return set({ records: state.records.filter((r) => !gone.has(r.id)) });
        }
        return set({ records: event.site === null ? [] : state.records.filter((r) => r.site !== event.site) });
      }
    }
  };

  const connect = () => {
    const port = chrome.runtime.connect({ name: CAPTURE.sessionPort });
    port.onMessage.addListener((message: SessionMessage) => apply(message));
    port.onDisconnect.addListener(() => {
      set({ connected: false });
      // The worker was stopped by Chrome; connecting wakes it and sends a fresh snapshot.
      setTimeout(connect, 250);
    });
  };
  connect();

  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async body(key: string): Promise<StoredBody | undefined> {
      db ??= openSessionDatabase(CAPTURE.databaseName);
      return (await db).bodies.get(key);
    },
  };
}

export type SessionClient = ReturnType<typeof createSessionClient>;

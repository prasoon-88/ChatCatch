import { CAPTURE, LAYOUT, UI_TEXT } from '@netsift/constants';
import { createRedactor, createSessionStore, DEFAULT_CLASSIFIERS, DEFAULT_REDACTION_RULES, type SessionStore } from '@netsift/core';
import { isRecorderMessage } from '../capture/protocol.ts';
import {
  originOf,
  type ControlRequest,
  type ControlResponse,
  type RecorderErrorEntry,
  type SessionMessage,
  type SiteStatus,
} from '../messages.ts';
import { PAGES } from '../paths.ts';
import { openSessionDatabase } from '../storage/session-database.ts';
import { createMerger, type Merger } from './merge.ts';
import { createSites } from './sites.ts';
import { createWebRequestCollector } from './web-request.ts';

// Chrome only wakes a service worker for listeners added synchronously at start-up, so
// every listener is registered below at the top level; each waits for `ready` inside.

const ports = new Set<chrome.runtime.Port>();
const broadcast = (message: SessionMessage) => {
  for (const port of ports) port.postMessage(message);
};

const MAX_ERRORS = 200;
let errors: RecorderErrorEntry[] = [];
const recordError = (entry: RecorderErrorEntry) => {
  errors = [...errors, entry].slice(-MAX_ERRORS);
  void chrome.storage.session.set({ errors });
  broadcast({ type: 'errors', errors });
};
const reportError = (site: string | null) => (error: unknown) => {
  recordError({ at: Date.now(), site, message: error instanceof Error ? error.message : String(error) });
};

const sites = createSites((list) => {
  broadcast({ type: 'sites', sites: list });
  scheduleBadges();
});

const tabSite = new Map<number, string>();
const collector = createWebRequestCollector();

let store!: SessionStore;
let merger!: Merger;

const ready = (async () => {
  const db = await openSessionDatabase(CAPTURE.databaseName);
  store = createSessionStore({
    bodyStore: db.bodies,
    recordStore: db.records,
    redactor: createRedactor(DEFAULT_REDACTION_RULES),
    classifiers: DEFAULT_CLASSIFIERS,
    maxRequests: LAYOUT.maxRequests,
  });
  await Promise.all([store.restore(), sites.ready]);
  errors = ((await chrome.storage.session.get('errors')).errors as RecorderErrorEntry[] | undefined) ?? [];
  merger = createMerger({
    store,
    waitMs: CAPTURE.mergeWaitMs,
    windowMs: CAPTURE.mergeWindowMs,
    now: () => Date.now(),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    onError: reportError(null),
  });
  store.subscribe((event) => {
    broadcast({ type: 'event', event });
    scheduleBadges();
  });
  // Registrations persist, but re-sync in case the extension was updated with new script paths.
  await sites.syncRegistrations();
})();
ready.catch(reportError(null));

// ------------------------------------------------------------------ site of a tab

async function siteOfTab(tabId: number): Promise<string | null> {
  if (tabId < 0) return null;
  const known = tabSite.get(tabId);
  if (known) return known;
  try {
    const tab = await chrome.tabs.get(tabId);
    const { origin } = originOf(tab.url);
    if (origin) tabSite.set(tabId, origin);
    return origin;
  } catch {
    return null;
  }
}

chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.url) {
    const { origin } = originOf(change.url);
    if (origin) tabSite.set(tabId, origin);
    else tabSite.delete(tabId);
    scheduleBadges();
  }
});
chrome.tabs.onRemoved.addListener((tabId) => tabSite.delete(tabId));
chrome.tabs.onActivated.addListener(() => scheduleBadges());

// ------------------------------------------------------------------ page recorder

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  const envelope = message as { channel?: unknown; payload?: unknown; type?: unknown };
  if (envelope.channel === CAPTURE.runtimeChannel) {
    void handleRecorder(envelope.payload, sender);
    return false;
  }
  if (typeof envelope.type === 'string') {
    handleControl(message as ControlRequest).then(
      (value) => sendResponse({ ok: true, value } satisfies ControlResponse),
      (error: unknown) => sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) } satisfies ControlResponse),
    );
    return true;
  }
  return false;
});

async function handleRecorder(payload: unknown, sender: chrome.runtime.MessageSender) {
  await ready;
  const tabId = sender.tab?.id ?? null;
  // The site comes from Chrome's sender info, never from the page.
  const site = originOf(sender.tab?.url).origin;
  if (tabId === null || !site || !sites.isCapturing(site)) return;
  tabSite.set(tabId, site);
  let message: unknown;
  try {
    message = typeof payload === 'string' ? JSON.parse(payload) : null;
  } catch {
    message = null;
  }
  if (!isRecorderMessage(message)) {
    recordError({ at: Date.now(), site, message: UI_TEXT.errorUnreadableRecorder });
    return;
  }
  if (message.kind === 'recorder-error') {
    recordError({ at: Date.now(), site, message: message.message, ...(message.url ? { url: message.url } : {}) });
    return;
  }
  await merger.recorder({
    key: `${tabId}:${sender.frameId ?? 0}:${sender.documentId ?? ''}:${message.id}`,
    state: message.state,
    request: { ...message.request, context: { site, tabId } },
  });
}

// ------------------------------------------------------------------ Chrome's request API

const filter: chrome.webRequest.RequestFilter = { urls: ['<all_urls>'] };

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return undefined;
    if (details.type === 'main_frame') {
      const { origin } = originOf(details.url);
      if (origin) tabSite.set(details.tabId, origin);
    }
    collector.start({
      requestId: details.requestId,
      url: details.url,
      method: details.method,
      type: details.type,
      tabId: details.tabId,
      timeStamp: details.timeStamp,
      requestBody: (details.requestBody as Parameters<typeof collector.start>[0]['requestBody']) ?? null,
    });
    return undefined;
  },
  filter,
  ['requestBody'],
);

chrome.webRequest.onSendHeaders.addListener(
  (details) => collector.headers({ requestId: details.requestId, ...(details.requestHeaders ? { requestHeaders: details.requestHeaders } : {}) }),
  filter,
  ['requestHeaders', 'extraHeaders'],
);

const finish = async (details: chrome.webRequest.OnCompletedDetails | chrome.webRequest.OnErrorOccurredDetails, error?: string) => {
  await ready;
  const site = await siteOfTab(details.tabId);
  if (!site || !sites.isCapturing(site)) {
    collector.end({ requestId: details.requestId, timeStamp: details.timeStamp }, { site: '', tabId: null });
    return;
  }
  const cache = details as chrome.webRequest.OnCompletedDetails;
  const done = collector.end(
    {
      requestId: details.requestId,
      timeStamp: details.timeStamp,
      ...(cache.statusCode !== undefined ? { statusCode: cache.statusCode } : {}),
      ...(cache.statusLine !== undefined ? { statusLine: cache.statusLine } : {}),
      ...(cache.responseHeaders ? { responseHeaders: cache.responseHeaders } : {}),
      ...(cache.fromCache !== undefined ? { fromCache: cache.fromCache } : {}),
      ...(error !== undefined ? { error } : {}),
    },
    { site, tabId: details.tabId },
  );
  if (done) await merger.chrome(done);
};

chrome.webRequest.onCompleted.addListener((details) => void finish(details).catch(reportError(null)), filter, ['responseHeaders', 'extraHeaders']);
chrome.webRequest.onErrorOccurred.addListener((details) => void finish(details, details.error).catch(reportError(null)), filter);

// ------------------------------------------------------------------ toolbar badge

let badgeTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleBadges() {
  if (badgeTimer) return;
  badgeTimer = setTimeout(() => {
    badgeTimer = null;
    void updateBadges().catch(reportError(null));
  }, 300);
}

async function updateBadges() {
  await ready;
  const counts = new Map<string, number>();
  for (const record of store.list()) if (record.site) counts.set(record.site, (counts.get(record.site) ?? 0) + 1);
  const tabs = await chrome.tabs.query({ active: true });
  await Promise.all(
    tabs.map(async (tab) => {
      if (tab.id === undefined) return;
      const { origin } = originOf(tab.url);
      const capturing = sites.isCapturing(origin);
      const count = origin ? (counts.get(origin) ?? 0) : 0;
      const text = capturing ? (count > 999 ? '999+' : String(count)) : origin && sites.get(origin) ? '❚❚' : '';
      await chrome.action.setBadgeText({ tabId: tab.id, text });
      await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: capturing ? '#B3261E' : '#5F6368' });
    }),
  );
}

// ------------------------------------------------------------------ floating window

async function openWindow(tabId: number | null) {
  const { windowId } = (await chrome.storage.session.get('windowId')) as { windowId?: number };
  if (windowId !== undefined) {
    try {
      await chrome.windows.update(windowId, { focused: true });
      if (tabId !== null) broadcast({ type: 'focus-tab', tabId, site: await siteOfTab(tabId) });
      return;
    } catch {
      // The window was closed; open a new one below.
    }
  }
  const url = chrome.runtime.getURL(`${PAGES.window}${tabId !== null ? `?tab=${tabId}` : ''}`);
  const created = await chrome.windows.create({ url, type: 'popup', width: CAPTURE.windowWidth, height: CAPTURE.windowHeight, focused: true });
  await chrome.storage.session.set({ windowId: created?.id });
}

chrome.windows.onRemoved.addListener((closed) => {
  void chrome.storage.session.get('windowId').then(({ windowId }) => {
    if (windowId === closed) void chrome.storage.session.remove('windowId');
  });
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'open-window') void openWindow(tab?.id ?? null).catch(reportError(null));
});

// ------------------------------------------------------------------ control requests

async function handleControl(request: ControlRequest): Promise<unknown> {
  await ready;
  switch (request.type) {
    case 'site-status': {
      const { origin, unsupported } = originOf(request.url);
      const site = origin ? sites.get(origin) : undefined;
      const status: SiteStatus = {
        origin,
        unsupported,
        state: site?.state ?? 'off',
        requests: origin ? store.list().filter((r) => r.site === origin).length : 0,
        errors: origin ? errors.filter((e) => e.site === origin).length : 0,
        since: site?.since ?? null,
        sites: sites.list(),
        hasAccess: origin ? await sites.hasAccess(origin) : false,
      };
      return status;
    }
    case 'enable-site':
      if (request.tabId !== null) tabSite.set(request.tabId, request.origin);
      return sites.enable(request.origin, request.tabId, request.reload);
    case 'pause-site':
      return sites.pause(request.origin);
    case 'resume-site':
      return sites.resume(request.origin);
    case 'stop-site':
      await sites.stop(request.origin);
      if (!request.keepLog) await store.clear(request.origin);
      return undefined;
    case 'open-window':
      return openWindow(request.tabId);
    case 'tab-site':
      return siteOfTab(request.tabId);
    case 'clear':
      merger.reset();
      return store.clear(request.site);
  }
}

chrome.permissions.onRemoved.addListener((removed) => {
  void sites.accessRemoved(removed.origins ?? []).catch(reportError(null));
});

// ------------------------------------------------------------------ session ports

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== CAPTURE.sessionPort) return;
  ports.add(port);
  port.onDisconnect.addListener(() => ports.delete(port));
  void ready.then(() => port.postMessage({ type: 'snapshot', records: store.list(), sites: sites.list(), errors } satisfies SessionMessage));
});

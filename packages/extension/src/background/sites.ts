import { UI_TEXT } from '@netsift/constants';
import { matchPattern, originOf, SCRIPT_FILES, type SiteInfo, type SiteState } from '../messages.ts';

const STORAGE_KEY = 'sites';
const RECORDER_ID = 'netsift-recorder';
const BRIDGE_ID = 'netsift-bridge';

/**
 * The sites the user turned on, and the content-script registrations that follow from
 * them. Capture on a site needs both: the user's grant of host access, and our recorder
 * registered for that site. Pausing unregisters the recorder but keeps the grant.
 */
export function createSites(onChange: (sites: SiteInfo[]) => void) {
  let sites: Record<string, SiteInfo> = {};
  const loaded = chrome.storage.local.get(STORAGE_KEY).then((stored) => {
    sites = (stored[STORAGE_KEY] as Record<string, SiteInfo> | undefined) ?? {};
  });

  const list = () => Object.values(sites).sort((a, b) => a.origin.localeCompare(b.origin));

  const save = async () => {
    await chrome.storage.local.set({ [STORAGE_KEY]: sites });
    await syncRegistrations();
    onChange(list());
  };

  /** Registers the recorder and bridge for every site that is on. One registration per world. */
  const syncRegistrations = async () => {
    const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [RECORDER_ID, BRIDGE_ID] });
    if (existing.length > 0) await chrome.scripting.unregisterContentScripts({ ids: existing.map((s) => s.id) });
    const matches = [...new Set(list().filter((s) => s.state === 'on').map((s) => matchPattern(s.origin)))];
    if (matches.length === 0) return;
    await chrome.scripting.registerContentScripts([
      { id: BRIDGE_ID, matches, js: [SCRIPT_FILES.bridge], runAt: 'document_start', allFrames: true, world: 'ISOLATED', persistAcrossSessions: true },
      { id: RECORDER_ID, matches, js: [SCRIPT_FILES.recorder], runAt: 'document_start', allFrames: true, world: 'MAIN', persistAcrossSessions: true },
    ]);
  };

  /** Starts capture in tabs already open on the site, from this moment on. */
  const injectIntoOpenTabs = async (origin: string, skipTabId: number | null) => {
    const tabs = await chrome.tabs.query({ url: matchPattern(origin) });
    await Promise.all(
      tabs
        .filter((tab) => tab.id !== undefined && tab.id !== skipTabId && originOf(tab.url).origin === origin)
        .map(async (tab) => {
          const target = { tabId: tab.id!, allFrames: true };
          await chrome.scripting.executeScript({ target, files: [SCRIPT_FILES.bridge], world: 'ISOLATED', injectImmediately: true });
          await chrome.scripting.executeScript({ target, files: [SCRIPT_FILES.recorder], world: 'MAIN', injectImmediately: true });
        }),
    );
  };

  const hasAccess = (origin: string) => chrome.permissions.contains({ origins: [matchPattern(origin)] });

  const setState = async (origin: string, state: SiteState) => {
    await loaded;
    const site = sites[origin];
    if (!site) throw new Error(UI_TEXT.errorNotCapturing(origin));
    sites = { ...sites, [origin]: { ...site, state } };
    await save();
  };

  return {
    ready: loaded,
    list,
    get: (origin: string): SiteInfo | undefined => sites[origin],
    isCapturing: (origin: string | null) => origin !== null && sites[origin]?.state === 'on',
    hasAccess,
    /** Call after the toolbar menu got the user's grant. */
    async enable(origin: string, tabId: number | null, reload: boolean) {
      await loaded;
      if (!(await hasAccess(origin))) {
        throw new Error(UI_TEXT.errorNoAccess(origin));
      }
      sites = { ...sites, [origin]: { origin, state: 'on', since: sites[origin]?.since ?? Date.now() } };
      await save();
      if (reload && tabId !== null) {
        await chrome.tabs.reload(tabId);
        await injectIntoOpenTabs(origin, tabId);
      } else {
        await injectIntoOpenTabs(origin, null);
      }
    },
    pause: (origin: string) => setState(origin, 'paused'),
    async resume(origin: string) {
      await setState(origin, 'on');
      await injectIntoOpenTabs(origin, null);
    },
    /** Turns the site off and gives its access back to Chrome. */
    async stop(origin: string) {
      await loaded;
      sites = Object.fromEntries(Object.entries(sites).filter(([key]) => key !== origin));
      await save();
      const pattern = matchPattern(origin);
      // Another captured site on the same host (another port) still needs the grant.
      const stillNeeded = list().some((s) => matchPattern(s.origin) === pattern);
      if (!stillNeeded) await chrome.permissions.remove({ origins: [pattern] });
    },
    /** Chrome or the user took access away (for example in chrome://extensions). */
    async accessRemoved(patterns: readonly string[]) {
      await loaded;
      const gone = list().filter((s) => patterns.includes(matchPattern(s.origin)));
      if (gone.length === 0) return;
      for (const site of gone) delete sites[site.origin];
      sites = { ...sites };
      await save();
    },
    syncRegistrations,
  };
}

export type Sites = ReturnType<typeof createSites>;

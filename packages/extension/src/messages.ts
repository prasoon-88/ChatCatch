import type { NetworkRequest, StoreEvent } from '@netsift/core';

export type SiteState = 'on' | 'paused';

export interface SiteInfo {
  origin: string;
  state: SiteState;
  /** When capture was turned on (ms since epoch). */
  since: number;
}

export interface RecorderErrorEntry {
  at: number;
  site: string | null;
  message: string;
  url?: string;
}

/** What the toolbar menu shows for the current tab. */
export interface SiteStatus {
  origin: string | null;
  /** Why this page can never be captured (chrome:// pages, the Web Store, files). */
  unsupported: string | null;
  state: SiteState | 'off';
  requests: number;
  errors: number;
  since: number | null;
  sites: SiteInfo[];
  hasAccess: boolean;
}

/** One-shot requests from the toolbar menu, the window and the panel to the background worker. */
export type ControlRequest =
  | { type: 'site-status'; tabId: number | null; url: string | null }
  | { type: 'enable-site'; origin: string; tabId: number | null; reload: boolean }
  | { type: 'pause-site'; origin: string }
  | { type: 'resume-site'; origin: string }
  | { type: 'stop-site'; origin: string; keepLog: boolean }
  | { type: 'open-window'; tabId: number | null }
  | { type: 'tab-site'; tabId: number }
  | { type: 'clear'; site: string | null };

export type ControlResponse<T = unknown> = { ok: true; value: T } | { ok: false; error: string };

/** Messages the background worker posts on a session port. */
export type SessionMessage =
  | { type: 'snapshot'; records: readonly NetworkRequest[]; sites: SiteInfo[]; errors: RecorderErrorEntry[] }
  | { type: 'event'; event: StoreEvent }
  | { type: 'sites'; sites: SiteInfo[] }
  | { type: 'errors'; errors: RecorderErrorEntry[] }
  | { type: 'focus-tab'; tabId: number; site: string | null };

/** Built file locations the background worker refers to. Must match the build. */
export const SCRIPT_FILES = {
  recorder: 'capture/recorder.js',
  bridge: 'capture/bridge.js',
} as const;

/** Origins the extension can capture: http and https pages only. */
export function originOf(url: string | null | undefined): { origin: string | null; unsupported: string | null } {
  if (!url) return { origin: null, unsupported: 'no-page' };
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return { origin: null, unsupported: 'protocol' };
    if (parsed.hostname === 'chromewebstore.google.com' || parsed.hostname === 'chrome.google.com') {
      return { origin: null, unsupported: 'store' };
    }
    return { origin: parsed.origin, unsupported: null };
  } catch {
    return { origin: null, unsupported: 'no-page' };
  }
}

/** Chrome match pattern covering an origin. Ports are not allowed in patterns, so all ports match. */
export function matchPattern(origin: string): string {
  const url = new URL(origin);
  return `${url.protocol}//${url.hostname}/*`;
}

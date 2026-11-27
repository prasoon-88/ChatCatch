import { CAPTURE } from '@netsift/constants';

// Runs in the extension's isolated world. Passes the recorder's messages to the background
// worker. Detail is a JSON string because objects do not cross between worlds.
const FLAG = '__netsiftBridge';
const scope = globalThis as unknown as Record<string, boolean>;

if (!scope[FLAG]) {
  scope[FLAG] = true;
  document.addEventListener(CAPTURE.pageEvent, (event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    if (typeof detail !== 'string') return;
    try {
      chrome.runtime.sendMessage({ channel: CAPTURE.runtimeChannel, payload: detail }).catch(() => {
        // The extension was reloaded or updated: this page's bridge is orphaned until reload.
      });
    } catch {
      // Same as above, thrown synchronously when the extension context is gone.
    }
  });
}

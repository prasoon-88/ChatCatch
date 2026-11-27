import { UI_TEXT } from '@netsift/constants';
import { useEffect, useState } from 'preact/hooks';
import { matchPattern, type SiteStatus } from '../messages.ts';
import { control } from '../ui/control.ts';
import { formatClock, hostOf } from '../ui/format.ts';

interface ActiveTab {
  id: number | null;
  url: string | null;
}

export function Popup({ tab }: { tab: ActiveTab }) {
  const [status, setStatus] = useState<SiteStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [justEnabled, setJustEnabled] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);

  const refresh = () =>
    control<SiteStatus>({ type: 'site-status', tabId: tab.id, url: tab.url }).then(setStatus, (e: unknown) =>
      setError(e instanceof Error ? e.message : String(e)),
    );
  useEffect(() => void refresh(), []);

  const run = (task: () => Promise<unknown>) =>
    task().then(refresh, (e: unknown) => setError(e instanceof Error ? e.message : String(e)));

  const openWindow = () => run(async () => {
    await control({ type: 'open-window', tabId: tab.id });
    window.close();
  });

  const capture = (origin: string) =>
    run(async () => {
      // Called straight from the click: Chrome only shows its prompt for a user action.
      const granted = await chrome.permissions.request({ origins: [matchPattern(origin)] });
      if (!granted) throw new Error(UI_TEXT.menuAccessDenied);
      await control({ type: 'enable-site', origin, tabId: tab.id, reload: false });
      setJustEnabled(true);
    });

  const OpenLink = (
    <button class="lnk" type="button" onClick={() => void openWindow()}>
      {UI_TEXT.menuOpenWindow} <span class="kbd">{UI_TEXT.shortcutOpenWindow}</span>
    </button>
  );

  if (!status) return <main class="pop">{error && <p class="error-text">{UI_TEXT.somethingWentWrong(error)}</p>}</main>;

  if (!status.origin) {
    return (
      <main class="pop">
        <p class="hint">{UI_TEXT.menuUnsupported}</p>
        <hr class="hr" />
        {OpenLink}
      </main>
    );
  }
  const origin = status.origin;

  if (status.state === 'off') {
    return (
      <main class="pop">
        <h1>{UI_TEXT.menuCaptureTitle}</h1>
        <div>
          <span class="host">{hostOf(origin)}</span> <span class="hint">{UI_TEXT.menuNotCaptured}</span>
        </div>
        <button class="btn primary" type="button" onClick={() => void capture(origin)}>
          {UI_TEXT.menuCaptureSite}
        </button>
        <p class="hint">{UI_TEXT.menuCaptureNote}</p>
        {error && <p class="error-text" role="alert">{error}</p>}
        <hr class="hr" />
        {OpenLink}
      </main>
    );
  }

  return (
    <main class="pop">
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span class={status.state === 'on' ? 'live' : 'live paused'}>
          {status.state === 'on' ? UI_TEXT.menuCapturing : UI_TEXT.menuPaused}
        </span>
        <span class="host">{hostOf(origin)}</span>
      </div>
      <p class="hint">{UI_TEXT.menuStatus(status.requests, status.errors, formatClock(status.since ?? Date.now()))}</p>
      {justEnabled && (
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <p class="hint" style={{ flex: 1 }}>{UI_TEXT.menuReloadHint}</p>
          <button class="btn" type="button" onClick={() => void run(async () => tab.id !== null && chrome.tabs.reload(tab.id))}>
            {UI_TEXT.menuReload}
          </button>
        </div>
      )}
      {error && <p class="error-text" role="alert">{error}</p>}
      <button class="btn primary" type="button" onClick={() => void openWindow()}>
        {UI_TEXT.menuOpenWindow} <span class="kbd">{UI_TEXT.shortcutOpenWindow}</span>
      </button>
      {confirmStop ? (
        <>
          <p class="hint">{UI_TEXT.menuStopQuestion}</p>
          <div class="row2">
            <button class="btn" type="button" onClick={() => void run(() => control({ type: 'stop-site', origin, keepLog: true }))}>
              {UI_TEXT.menuKeepLog}
            </button>
            <button class="btn" type="button" onClick={() => void run(() => control({ type: 'stop-site', origin, keepLog: false }))}>
              {UI_TEXT.menuDeleteLog}
            </button>
          </div>
        </>
      ) : (
        <div class="row2">
          <button
            class="btn"
            type="button"
            onClick={() => void run(() => control({ type: status.state === 'on' ? 'pause-site' : 'resume-site', origin }))}
          >
            {status.state === 'on' ? UI_TEXT.menuPause : UI_TEXT.menuResume}
          </button>
          <button class="btn" type="button" onClick={() => setConfirmStop(true)}>
            {UI_TEXT.menuStop}
          </button>
        </div>
      )}
      <hr class="hr" />
      <div class="hint">{UI_TEXT.menuSites(status.sites.length)}</div>
      <ul class="sites">
        {status.sites.map((s) => (
          <li key={s.origin}>
            <span class={s.state === 'on' ? 'live' : 'live paused'} aria-label={s.state === 'on' ? UI_TEXT.menuCapturing : UI_TEXT.menuPaused} />
            <span class="mono">{hostOf(s.origin)}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}

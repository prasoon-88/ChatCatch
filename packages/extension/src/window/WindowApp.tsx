import { UI_TEXT } from '@netsift/constants';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { matchPattern, type SiteInfo } from '../messages.ts';
import { control } from '../ui/control.ts';
import { hostOf } from '../ui/format.ts';
import { useStore } from '../ui/hooks.ts';
import { Inspector } from '../ui/Inspector.tsx';
import type { SessionClient } from '../ui/session-client.ts';

interface Target {
  site: string | null;
  tabId: number | null;
}

export function WindowApp({ client, target: initial, onTarget }: { client: SessionClient; target: Target; onTarget(listener: (t: Target) => void): void }) {
  const session = useStore(client);
  const [target, setTarget] = useState<Target>(initial);
  const [scope, setScope] = useState<'tab' | 'site'>(initial.tabId !== null ? 'tab' : 'site');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => onTarget(setTarget), [onTarget]);

  // With no site chosen, show the first site being captured.
  const site = target.site ?? session.sites[0]?.origin ?? null;
  const info: SiteInfo | undefined = session.sites.find((s) => s.origin === site);
  useEffect(() => {
    document.title = site ? UI_TEXT.windowTitle(hostOf(site)) : UI_TEXT.windowNoSite;
  }, [site]);

  const records = useMemo(
    () =>
      session.records.filter(
        (r) => r.site === site && (scope === 'site' || target.tabId === null || r.tabId === target.tabId),
      ),
    [session.records, site, scope, target.tabId],
  );
  const errors = useMemo(() => session.errors.filter((e) => e.site === site), [session.errors, site]);
  const run = (task: Promise<unknown>) => task.then(() => setError(null), (e: unknown) => setError(e instanceof Error ? e.message : String(e)));

  const allSites = useMemo(() => {
    const list = session.sites.map((s) => s.origin);
    return site && !list.includes(site) ? [site, ...list] : list;
  }, [session.sites, site]);

  const capture = async (reload: boolean) => {
    if (!site) return;
    // Must run straight from the click: Chrome only shows its prompt for a user action.
    const granted = await chrome.permissions.request({ origins: [matchPattern(site)] });
    if (!granted) throw new Error(UI_TEXT.menuAccessDenied);
    await control({ type: 'enable-site', origin: site, tabId: target.tabId, reload });
  };

  return (
    <div class="app">
      <div class="site">
        {allSites.length > 0 ? (
          <select
            class="pick"
            aria-label={UI_TEXT.pickSite}
            value={site ?? ''}
            onChange={(e) => setTarget({ site: (e.target as HTMLSelectElement).value, tabId: null })}
          >
            {allSites.map((origin) => (
              <option key={origin} value={origin}>
                {hostOf(origin)}
              </option>
            ))}
          </select>
        ) : (
          <strong>{UI_TEXT.windowNoSite}</strong>
        )}
        {info?.state === 'on' && <span class="live">{UI_TEXT.menuCapturing}</span>}
        {info?.state === 'paused' && <span class="live paused">{UI_TEXT.menuPaused}</span>}
        {site && !info && <span class="cnt">{UI_TEXT.siteNotCapturing}</span>}
        <span class="spacer" />
        {info && target.tabId !== null && (
          <>
            <span class="cnt">{UI_TEXT.showLabel}</span>
            <div class="seg" role="group" aria-label={UI_TEXT.showLabel}>
              <button type="button" aria-pressed={scope === 'tab'} onClick={() => setScope('tab')}>
                {UI_TEXT.showThisTab}
              </button>
              <button type="button" aria-pressed={scope === 'site'} onClick={() => setScope('site')}>
                {UI_TEXT.showAllTabs}
              </button>
            </div>
          </>
        )}
      </div>
      {error && (
        <div class="banner err" role="alert">
          {error}
        </div>
      )}
      {!session.connected ? null : !site ? (
        <div class="empty">
          <p>{UI_TEXT.noSites}</p>
        </div>
      ) : !info ? (
        <div class="empty">
          <h2>{UI_TEXT.windowOffTitle(hostOf(site))}</h2>
          <p>{UI_TEXT.windowOffBody}</p>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button class="btn primary" type="button" style={{ height: '30px' }} onClick={() => void run(capture(true))}>
              {UI_TEXT.captureAndReload}
            </button>
            <button class="btn" type="button" style={{ height: '30px' }} onClick={() => void run(capture(false))}>
              {UI_TEXT.captureFromNow}
            </button>
          </div>
          {session.sites.length > 0 && (
            <ul class="sites" aria-label={UI_TEXT.sitesCapturing}>
              <li class="muted">{UI_TEXT.sitesCapturing}</li>
              {session.sites.map((s) => (
                <li key={s.origin}>
                  <span class={s.state === 'on' ? 'live' : 'live paused'} aria-label={s.state === 'on' ? UI_TEXT.menuCapturing : UI_TEXT.menuPaused} />
                  <button type="button" onClick={() => setTarget({ site: s.origin, tabId: null })}>
                    {hostOf(s.origin)}
                  </button>
                  <span class="r">{UI_TEXT.requestCount(session.records.filter((r) => r.site === s.origin).length)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <Inspector
          requests={records}
          errors={errors}
          capturing={info.state === 'on'}
          canPause
          onPauseToggle={() => void run(control({ type: info.state === 'on' ? 'pause-site' : 'resume-site', origin: info.origin }))}
          onClear={() => void run(control({ type: 'clear', site }))}
          loadBody={client.body}
          empty={UI_TEXT.waitingFirst}
        />
      )}
    </div>
  );
}

import { UI_TEXT } from '@netsift/constants';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { control } from '../ui/control.ts';
import { hostOf } from '../ui/format.ts';
import { useStore } from '../ui/hooks.ts';
import { Inspector } from '../ui/Inspector.tsx';
import type { SessionClient } from '../ui/session-client.ts';

/**
 * The DevTools tab: the same session the floating window shows, limited to the inspected
 * tab. Capture itself runs in the background, so it already holds what happened before
 * DevTools opened.
 */
export function App({ client, tabId }: { client: SessionClient; tabId: number }) {
  const session = useStore(client);
  const [site, setSite] = useState<string | null>(null);
  useEffect(() => {
    void control<string | null>({ type: 'tab-site', tabId }).then(setSite, () => setSite(null));
  }, [tabId, session.records.length]);
  const info = session.sites.find((s) => s.origin === site);
  const records = useMemo(() => session.records.filter((r) => r.tabId === tabId), [session.records, tabId]);

  return (
    <div class="app">
      {info ? (
        <Inspector
          requests={records}
          errors={session.errors.filter((e) => e.site === site)}
          capturing={info.state === 'on'}
          canPause
          onPauseToggle={() => void control({ type: info.state === 'on' ? 'pause-site' : 'resume-site', origin: info.origin })}
          onClear={() => void control({ type: 'clear', site })}
          loadBody={client.body}
          empty={UI_TEXT.waitingFirst}
        />
      ) : (
        <div class="empty">
          <h2>{site ? UI_TEXT.windowOffTitle(hostOf(site)) : UI_TEXT.menuCaptureTitle}</h2>
          <p>{UI_TEXT.panelTurnOn}</p>
        </div>
      )}
    </div>
  );
}

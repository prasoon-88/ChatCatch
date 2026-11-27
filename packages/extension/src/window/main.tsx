import { render } from 'preact';
import { UI_TEXT } from '@netsift/constants';
import { control } from '../ui/control.ts';
import { createSessionClient } from '../ui/session-client.ts';
import { applyTheme } from '../ui/theme.ts';
import '../ui/ui.css';
import { WindowApp } from './WindowApp.tsx';

applyTheme();
document.title = UI_TEXT.windowNoSite;

type Target = { site: string | null; tabId: number | null };
let notify: (target: Target) => void = () => {};
const client = createSessionClient((tabId, site) => notify({ site, tabId }));

const tabParam = new URLSearchParams(location.search).get('tab');
const tabId = tabParam && /^\d+$/.test(tabParam) ? Number(tabParam) : null;
const site = tabId !== null ? await control<string | null>({ type: 'tab-site', tabId }).catch(() => null) : null;

const mount = document.getElementById('app');
if (!mount) throw new Error('The window page is missing its #app element.');
render(<WindowApp client={client} target={{ site, tabId }} onTarget={(listener) => (notify = listener)} />, mount);

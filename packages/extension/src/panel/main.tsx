import { render } from 'preact';
import { BRAND } from '@netsift/constants';
import { createSessionClient } from '../ui/session-client.ts';
import { applyTheme } from '../ui/theme.ts';
import '../ui/ui.css';
import { App } from './App.tsx';

applyTheme();
document.title = BRAND.name;

const client = createSessionClient(() => {});
const mount = document.getElementById('app');
if (!mount) throw new Error('The panel page is missing its #app element.');
render(<App client={client} tabId={chrome.devtools.inspectedWindow.tabId} />, mount);

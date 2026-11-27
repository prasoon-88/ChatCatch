import { render } from 'preact';
import { BRAND } from '@netsift/constants';
import { applyTheme } from '../ui/theme.ts';
import '../ui/ui.css';
import { Popup } from './Popup.tsx';

applyTheme();
document.title = BRAND.name;

// activeTab gives the menu the current tab's address for as long as it is open.
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const mount = document.getElementById('app');
if (!mount) throw new Error('The toolbar menu page is missing its #app element.');
render(<Popup tab={{ id: tab?.id ?? null, url: tab?.url ?? null }} />, mount);

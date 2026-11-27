import { render } from 'preact';
import { BRAND } from '@promptlens/constants';
import { App } from './App.tsx';

document.title = `${BRAND.name} · ${BRAND.panelTitle}`;

// Brand colors come from constants, exposed to the stylesheet as CSS variables.
const root = document.documentElement.style;
root.setProperty('--brand-primary', BRAND.colors.primary);
root.setProperty('--brand-primary-strong', BRAND.colors.primaryStrong);
root.setProperty('--brand-on-primary', BRAND.colors.onPrimary);

const mount = document.getElementById('app');
if (!mount) {
  throw new Error('The panel page is missing its #app element.');
}
render(<App />, mount);

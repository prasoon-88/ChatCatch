import { ASSETS, BRAND, UI_TEXT } from '@promptlens/constants';

export function App() {
  return (
    <main class="panel">
      <header class="panel__header">
        <img class="panel__logo" src={`/${ASSETS.logo}`} alt="" width={20} height={20} />
        <span class="panel__name">{BRAND.name}</span>
        <span class="panel__tagline">{BRAND.tagline}</span>
      </header>
      <section class="panel__empty">
        <h1>{UI_TEXT.emptyStateTitle}</h1>
        <p>{UI_TEXT.emptyStateBody}</p>
        <p class="panel__note">{UI_TEXT.privacyNote}</p>
      </section>
    </main>
  );
}

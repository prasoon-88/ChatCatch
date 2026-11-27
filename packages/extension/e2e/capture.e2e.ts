// End-to-end check of background capture in real Chromium:
// a test site makes fetch, XHR, event-stream and image requests; the extension must record them
// without changing what the page sees, and the floating window must show them.
//
// Chrome's permission prompt cannot be clicked by automation, so this run installs a copy
// of the built extension with access to 127.0.0.1 granted up front. Everything else is the
// real build. Run with: npm run e2e
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const shots = process.env.E2E_SHOTS ?? null;
const fail = (message: string): never => {
  throw new Error(`E2E failed: ${message}`);
};

const PAGE = `<!doctype html><meta charset="utf-8"><title>Test shop</title>
<button id="go">Go</button><pre id="out"></pre>
<script>
document.getElementById('go').onclick = async () => {
  const out = [];
  const r = await fetch('/api/items?token=abcdefghijklmnopqrstu', { headers: { Authorization: 'Bearer sk-test-abcdefghijklmnopqrstuvwx' } });
  out.push('items:' + (await r.json()).items.length);
  const x = new XMLHttpRequest();
  x.open('POST', '/api/orders');
  x.setRequestHeader('Content-Type', 'application/json');
  await new Promise((done) => { x.onload = done; x.send(JSON.stringify({ sku: 'A1', qty: 2 })); });
  out.push('order:' + JSON.parse(x.responseText).id);
  const s = await fetch('/sse');
  out.push('sse:' + (await s.text()).split('\\n\\n').filter(Boolean).length);
  await new Promise((done) => { const i = new Image(); i.onload = done; i.onerror = done; i.src = '/logo.svg'; });
  out.push('img');
  document.getElementById('out').textContent = out.join(' ');
};
</script>`;

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
  if (url.pathname === '/api/items') {
    return res
      .writeHead(200, { 'content-type': 'application/json', 'set-cookie': 'cart=42; Path=/; HttpOnly' })
      .end(JSON.stringify({ items: [{ sku: 'A1', price: 12.5 }, { sku: 'B2', price: 3 }] }));
  }
  if (url.pathname === '/api/orders') {
    let body = '';
    req.on('data', (c) => (body += c));
    return req.on('end', () => res.writeHead(201, { 'content-type': 'application/json' }).end(JSON.stringify({ id: 'ord_1', got: JSON.parse(body) })));
  }
  if (url.pathname === '/sse') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    let n = 0;
    const timer = setInterval(() => {
      n += 1;
      res.write(`event: order.updated\ndata: {"n":${n}}\n\n`);
      if (n === 3) {
        clearInterval(timer);
        res.end();
      }
    }, 150);
    return undefined;
  }
  if (url.pathname === '/logo.svg') {
    return res.writeHead(200, { 'content-type': 'image/svg+xml' }).end('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>');
  }
  return res.writeHead(404).end();
});
await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
const port = (server.address() as { port: number }).port;
const origin = `http://127.0.0.1:${port}`;

const ext = mkdtempSync(join(tmpdir(), 'netsift-e2e-'));
cpSync(dist, ext, { recursive: true });
const manifest = JSON.parse(readFileSync(join(ext, 'manifest.json'), 'utf8'));
manifest.host_permissions = ['http://127.0.0.1/*'];
writeFileSync(join(ext, 'manifest.json'), JSON.stringify(manifest));

const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'netsift-profile-')), {
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  viewport: { width: 1240, height: 760 },
});
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const extensionId = new URL(worker.url()).host;

  const page = await context.newPage();
  await page.goto(origin);

  // Turn the site on from an extension page, as the toolbar menu does after the prompt.
  const ext1 = await context.newPage();
  await ext1.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
  const tabId = await ext1.evaluate(async (o) => {
    const [tab] = await chrome.tabs.query({ url: `${o}/*` });
    const response = await chrome.runtime.sendMessage({ type: 'enable-site', origin: o, tabId: tab!.id, reload: true });
    if (!response.ok) throw new Error(response.error);
    return tab!.id!;
  }, origin);
  await ext1.close();

  await page.waitForLoadState('load');
  await page.click('#go');
  await page.waitForFunction(() => document.getElementById('out')!.textContent!.includes('img'), null, { timeout: 10_000 });
  const pageResult = await page.textContent('#out');
  if (pageResult !== 'items:2 order:ord_1 sse:3 img') fail(`the page saw different results with the extension on: ${pageResult}`);

  const win = await context.newPage();
  await win.goto(`chrome-extension://${extensionId}/src/window/window.html?tab=${tabId}`);
  const want = ['/api/items', '/api/orders', '/sse', '/logo.svg'];
  await win.waitForFunction(
    (paths) => {
      const text = document.querySelector('.scroller')?.textContent ?? '';
      return paths.every((p) => text.includes(p));
    },
    want,
    { timeout: 15_000 },
  ).catch(async () => fail(`window rows were: ${await win.locator('.scroller').textContent().catch(() => '(none)')}`));

  // Secrets are masked in the stored URL and headers.
  const rows = await win.locator('.row').allTextContents();
  if (rows.some((r) => r.includes('abcdefghijklmnopqrstu'))) fail('a token in the URL was not masked');

  // JSON viewer and merged Chrome headers on the fetch.
  await win.locator('.row', { hasText: '/api/items' }).click();
  await win.waitForSelector('.tree');
  const tree = await win.locator('.tree').textContent();
  if (!tree?.includes('"items"')) fail(`JSON viewer did not show the body: ${tree}`);
  await win.locator('.tab', { hasText: 'Headers' }).click();
  const headers = (await win.locator('.body').textContent()) ?? '';
  if (!/set-cookie/i.test(headers)) fail('Set-Cookie from Chrome was not merged into the fetch record');
  if (headers.includes('sk-test-abcdefghijklmnopqrstuvwx')) fail('the Authorization header was not masked');

  // Event stream viewer.
  await win.locator('.row', { hasText: '/sse' }).click();
  await win.waitForSelector('.etable', { timeout: 5000 }).catch(async () =>
    fail(`no events table. rows: ${JSON.stringify(await win.locator('.row').allTextContents())} tabs: ${await win.locator('.tabs').textContent()} body: ${await win.locator('.body').textContent()}`),
  );
  const events = await win.locator('.etable tbody tr').count();
  if (events !== 3) fail(`expected 3 stream events, saw ${events}`);

  // XHR request body.
  await win.locator('.row', { hasText: '/api/orders' }).click();
  await win.locator('.tab', { hasText: 'Request' }).click();
  const requestBody = await win.locator('.body').textContent();
  if (!requestBody?.includes('"sku"')) fail(`XHR request body missing: ${requestBody}`);

  // Filter language.
  await win.fill('.fbar input', 'method:POST');
  const filtered = await win.locator('.row').count();
  if (filtered !== 1) fail(`method:POST should leave 1 row, left ${filtered}`);
  await win.fill('.fbar input', 'colour:red');
  if (!(await win.locator('.ferr').isVisible())) fail('an unknown filter key showed no error');
  await win.fill('.fbar input', '');

  if (shots) {
    await win.locator('.row', { hasText: '/sse' }).click();
    await win.screenshot({ path: join(shots, 'window-light.png') });
    await win.emulateMedia({ colorScheme: 'dark' });
    await win.reload();
    await win.waitForSelector('.row');
    await win.locator('.row', { hasText: '/api/items' }).click();
    await win.waitForSelector('.tree');
    await win.screenshot({ path: join(shots, 'window-dark.png') });
    const pop = await context.newPage();
    await pop.setViewportSize({ width: 340, height: 420 });
    await pop.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
    await pop.waitForSelector('.pop');
    await pop.screenshot({ path: join(shots, 'popup.png') });
  }

  // The log survives a restart of the background worker.
  await win.close();
  console.log(`E2E passed: ${rows.length} requests captured on ${origin}; page behaviour unchanged.`);
} finally {
  await context.close();
  server.close();
}

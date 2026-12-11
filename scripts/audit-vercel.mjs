import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.AUDIT_URL || 'http://localhost:3002';
const canonical = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://comunidadetransbordo.com.br').href;
const output = process.env.AUDIT_OUTPUT || 'outputs/vercel-audit';
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
const results = { url: base, checkedAt: new Date().toISOString(), pages: [] };
await mkdir(output, { recursive: true });
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 1000 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (event) => errors.push(event.message));
    const response = await page.goto(base, { waitUntil: 'networkidle' });
    assert.equal(response.status(), 200);
    assert.equal(await page.locator('h1').count(), 1);
    assert.equal(await page.locator('.inside-section .inside-tile').count(), 12);
    assert.equal(await page.locator('.inside-section img[src$="inside-conexao-outubro-2026.jpeg"]').count(), 1);
    await page.waitForFunction(() => document.querySelector('.site-shell'));
    await page.screenshot({ path: `${output}/${width}-top.png` });
    for (const image of await page.locator('img:visible').all()) await image.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(async () => {
      await Promise.race([
        Promise.all([...document.images].filter((image) => image.getBoundingClientRect().width > 0).map((image) => image.decode().catch(() => {}))),
        new Promise((resolve) => setTimeout(resolve, 5000)),
      ]);
    });
    const state = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      broken: [...document.images].filter((image) => image.getBoundingClientRect().width > 0 && !image.naturalWidth).map((image) => image.getAttribute('src')),
      missingAlt: [...document.images].filter((image) => !image.hasAttribute('alt')).length,
      canonical: document.querySelector('link[rel=canonical]')?.getAttribute('href'),
      community: [...document.querySelectorAll('a')].filter((a) => a.href.includes('chat.whatsapp.com')).map((a) => a.href),
      support: [...document.querySelectorAll('a')].filter((a) => a.href.includes('wa.me')).map((a) => a.href),
      checkout: document.querySelector('a[href="/checkout"]') !== null,
    }));
    assert.equal(state.overflow, false, `Overflow at ${width}`);
    assert.deepEqual(state.broken, []);
    assert.equal(state.missingAlt, 0);
    assert.equal(new URL(state.canonical).href, canonical);
    assert.ok(state.community.includes('https://chat.whatsapp.com/J2aVC1luR381ARWDt9cSfa'));
    assert.ok(state.support.length > 0 && state.support.every((url) => url.includes('5515997362947')));
    assert.equal(state.checkout, true);
    assert.deepEqual(errors, []);
    await page.screenshot({ path: `${output}/${width}-full.png`, fullPage: true });
    results.pages.push({ width, ...state, errors });
    await context.close();
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  await page.goto(`${base}/editor`, { waitUntil: 'networkidle' });
  assert.equal(await page.locator('input[name="email"]').inputValue(), '');
  const anonymous = await context.request.get(`${base}/api/editor/analytics`);
  assert.equal(anonymous.status(), 401);
  const configResponse = await context.request.get(`${base}/api/editor/config`);
  assert.equal(configResponse.status(), 200);
  assert.equal((await configResponse.json()).ok, true);
  if (process.env.EDITOR_TEST_PASSWORD) {
    await page.locator('input[name="email"]').fill(process.env.EDITOR_TEST_EMAIL ?? '');
    await page.locator('input[name="password"]').fill(process.env.EDITOR_TEST_PASSWORD);
    await page.getByRole('button', { name: 'Entrar e editar', exact: true }).click();
    await page.locator('.inline-editor-toolbar').waitFor({ timeout: 30000 });
    const editable = await page.locator('[contenteditable="true"]').count();
    assert.ok(editable > 30, `Expected editor controls, got ${editable}`);
    for (const name of ['comunidade-grupo-atualizado.jpeg', 'momento-julho-atualizado.jpeg', 'inside-rancho-polparia.jpeg']) {
      const photo = page.locator(`.editable-image-shell:has(img[src$="${name}"])`);
      const expected = 1;
      assert.equal(await photo.count(), expected, `New photo remains editable: ${name}`);
      assert.equal(await photo.locator('input[type="file"]').count(), expected);
    }
    for (const name of ['registro-crachas-transbordo.jpeg', 'registro-trofeus-transbordo.jpeg']) {
      const photo = page.locator(`.memory-card .editable-image-shell:has(img[src$="${name}"])`);
      assert.equal(await photo.count(), 1, `Editable replacement image: ${name}`);
      assert.equal(await photo.locator('input[type="file"]').count(), 1);
      await photo.scrollIntoViewIfNeeded();
      const bounds = await photo.boundingBox();
      assert.ok(bounds.width > 100 && bounds.height > 100, `Collapsed editor image: ${name}`);
      const caption = await photo.locator('..').locator('figcaption').boundingBox();
      assert.ok(caption.y >= bounds.y + bounds.height - 2, `Caption overlapping editor image: ${name}`);
    }
    await page.locator('.memory-section').screenshot({ path: `${output}/editor-registros.png` });
    assert.equal(await page.locator('.inside-section img[src$="inside-07.jpeg"]').count(), 0);
    assert.equal(await page.locator('.inside-section .inside-tile').count(), 12);
    assert.equal(await page.locator('.inside-section .editable-image-shell:has(img[src$="inside-conexao-outubro-2026.jpeg"]) input[type="file"]').count(), 1);
    assert.equal(await page.locator('[data-moment="0"] img[src$="primeiro-encontro-transbordo.jpeg"]').count(), 1);
    await page.evaluate(() => window.scrollTo(0, 0));
    const analytics = await context.request.get(`${base}/api/editor/analytics`);
    assert.equal(analytics.status(), 200);
    assert.equal((await analytics.json()).ok, true);
    await page.screenshot({ path: `${output}/editor.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const toolbarBounds = await page.locator('.inline-editor-toolbar').boundingBox();
    const headerBounds = await page.locator('.site-header').boundingBox();
    assert.ok(headerBounds.y >= toolbarBounds.y + toolbarBounds.height, 'Mobile editor toolbar must not cover navigation');
    assert.ok(headerBounds.height <= 70, 'Compact navigation also in mobile editor');
    await page.locator('.mobile-menu summary').click();
    assert.equal(await page.locator('.mobile-menu').evaluate(el => el.open), true);
    await page.screenshot({ path: `${output}/editor-mobile-menu.png` });
    await page.locator('.mobile-menu summary').press('Escape');
    results.editor = { loggedIn: true, editable, analytics: true, loginInitiallyEmpty: true };
    const logout = await context.request.post(`${base}/api/editor/logout`, { headers: { origin: base } });
    assert.equal(logout.status(), 200);
    assert.equal((await (await context.request.get(`${base}/api/editor/session`)).json()).authenticated, false);
  }
  const checkout = await context.request.head(`${base}/checkout`, { maxRedirects: 0 });
  assert.equal(checkout.status(), 302);
  assert.match(checkout.headers().location, /^https:\/\/www.sympla.com.br/);
  results.checkout = { status: checkout.status(), target: checkout.headers().location };
  for (const path of ['/robots.txt', '/sitemap.xml', '/og.png', '/favicon.svg', '/fonts/cormorant-garamond-latin.woff2', '/fonts/montserrat-latin.woff2', '/fonts/allura-latin.woff2']) {
    const response = await context.request.get(`${base}${path}`);
    assert.equal(response.status(), 200, path);
  }
  await context.close();
  await writeFile(`${output}/results.json`, JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}

import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { defaultEditorConfig } from '../app/editor-config.ts';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.AUDIT_URL || 'http://localhost:3008';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname)) throw new Error('Only run this editable fixture locally.');
const browser = await chromium.launch({ headless: true, channel: 'msedge' });
let stored = structuredClone(defaultEditorConfig);
let failSave = false;
let failRead = false;
let releaseSave;
let pauseSave = false;
let writes = 0;
const errors = [];
async function context(authenticated) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  await ctx.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data = { ok: true };
    if (path === '/api/editor/session') data.authenticated = authenticated;
    if (path === '/api/editor/analytics') data.analytics = {};
    if (path === '/api/editor/config') {
      if (route.request().method() === 'PUT') {
        writes++;
        if (failSave) return route.fulfill({ status: 503, json: { ok: false } });
        const submitted = route.request().postDataJSON().config;
        if (pauseSave) await new Promise((resolve) => { releaseSave = resolve; });
        stored = submitted;
      } else if (failRead) return route.fulfill({ status: 503, json: { ok: false } });
      data.config = stored;
    }
    await route.fulfill({ json: data });
  });
  return ctx;
}

try {
  const editorContext = await context(true);
  const visitorContext = await context(false);
  const editor = await editorContext.newPage();
  const visitor = await visitorContext.newPage();
  for (const page of [editor, visitor]) page.on('pageerror', (error) => errors.push(error.message));
  await visitor.clock.install();
  await visitor.goto(base);
  await visitor.locator('#hero-title').waitFor();
  await editor.goto(`${base}/editor`);
  let fileChoosers = 0;
  editor.on('filechooser', () => { fileChoosers++; });
  const badges = editor.locator('.stage-media .status');
  await badges.first().waitFor();
  assert.equal(await badges.count(), 7);
  for (let index = 0; index < 7; index++) {
    const badge = badges.nth(index);
    await badge.click();
    assert.ok(await badge.evaluate((element) => document.activeElement === element));
    await badge.fill(`Participante ${index + 1}`);
    await badge.press('Tab');
  }
  assert.equal(fileChoosers, 0, 'Editing a badge must not open the photo chooser');
  await badges.first().fill('');
  await badges.first().press('Tab');
  await editor.getByRole('button', { name: 'Salvar e publicar', exact: true }).click();
  await editor.getByText('Publicado para todos', { exact: true }).waitFor();
  await visitor.clock.fastForward(31_000);
  await visitor.getByText('Participante 7', { exact: true }).waitFor({ state: 'attached' }).catch(async (error) => {
    console.error(JSON.stringify({ saved: stored.content, publicBadges: await visitor.locator('.stage-media .status').allTextContents(), visibility: await visitor.evaluate(() => document.visibilityState) }));
    throw error;
  });
  assert.equal(await visitor.locator('.stage-media .status').count(), 6);
  await editor.reload();
  await badges.first().waitFor();
  assert.equal(await badges.first().innerText(), '');
  await editor.setViewportSize({ width: 390, height: 844 });
  await badges.first().click();
  assert.ok(await badges.first().evaluate((element) => document.activeElement === element));
  await badges.first().fill('Palestrante');
  await badges.first().press('Tab');
  await editor.getByRole('button', { name: 'Salvar e publicar', exact: true }).click();
  await editor.getByText('Publicado para todos', { exact: true }).waitFor();
  await visitor.clock.fastForward(31_000);
  await visitor.getByText('Palestrante', { exact: true }).waitFor({ state: 'attached' });
  assert.equal(await visitor.locator('.stage-media .status').count(), 7);
  await editor.setViewportSize({ width: 1440, height: 1000 });
  const title = editor.getByRole('textbox', { name: 'Editar linha 1 do titulo principal', exact: true });
  await title.fill('Título publicado de teste');
  // Clicking Save directly must commit the active text field before publication.
  await editor.getByRole('button', { name: 'Salvar e publicar', exact: true }).click();
  await editor.getByText('Publicado para todos', { exact: true }).waitFor();
  assert.equal(stored.hero.titleLines[0], 'Título publicado de teste');
  await visitor.clock.fastForward(31_000);
  await visitor.getByText('Título publicado de teste', { exact: true }).waitFor();

  const photo = editor.locator('.hero input[type="file"]').first();
  await photo.setInputFiles('public/transbordo/inside-conexao-outubro-2026.jpeg');
  await editor.locator('.hero img[src^="data:image/jpeg"]').first().waitFor();
  await editor.getByRole('button', { name: 'Ajustes', exact: true }).click();
  await editor.getByLabel('Pink principal', { exact: true }).fill('#e01897');
  await editor.getByLabel('Comunidade', { exact: true }).uncheck();
  await editor.keyboard.press('Escape');
  await editor.getByRole('button', { name: 'Salvar e publicar', exact: true }).click();
  await editor.getByText('Publicado para todos', { exact: true }).waitFor();
  await visitor.clock.fastForward(31_000);
  await visitor.locator('.hero img[src^="data:image/jpeg"]').first().waitFor();
  await visitor.locator('#comunidade').waitFor({ state: 'hidden' });
  assert.equal(stored.theme.primaryPink, '#e01897');

  failRead = true;
  await visitor.clock.fastForward(31_000);
  assert.ok((await visitor.locator('#hero-title').innerText()).includes('Título publicado de teste'));
  failRead = false;
  failSave = true;
  await title.fill('Rascunho preservado');
  await editor.getByRole('button', { name: 'Salvar e publicar', exact: true }).click();
  await editor.locator('.inline-editor-error').waitFor();
  assert.equal(await title.innerText(), 'Rascunho preservado');
  assert.equal(stored.hero.titleLines[0], 'Título publicado de teste');
  assert.equal(await editor.getByText('Publicado para todos', { exact: true }).count(), 0);

  failSave = false;
  pauseSave = true;
  const before = writes;
  await editor.getByRole('button', { name: 'Salvar e publicar', exact: true }).click();
  await title.fill('Edição durante a publicação');
  await title.press('Tab');
  assert.ok(await editor.getByRole('button', { name: 'Publicando...', exact: true }).isDisabled());
  assert.equal(writes, before + 1);
  releaseSave();
  await editor.getByText('Alterações não publicadas', { exact: true }).waitFor();
  assert.equal(await title.innerText(), 'Edição durante a publicação');
  assert.equal(stored.hero.titleLines[0], 'Rascunho preservado');
  pauseSave = false;
  await editor.getByRole('button', { name: 'Salvar e publicar', exact: true }).click();
  await editor.getByText('Publicado para todos', { exact: true }).waitFor();

  const freshContext = await context(false);
  const fresh = await freshContext.newPage();
  await fresh.goto(base);
  await fresh.getByText('Edição durante a publicação', { exact: true }).waitFor();
  await fresh.locator('.hero img[src^="data:image/jpeg"]').first().waitFor();
  assert.equal(await freshContext.cookies().then((all) => all.length), 0);
  await mkdir('outputs/publication-audit', { recursive: true });
  await editor.screenshot({ path: 'outputs/publication-audit/editor-desktop.png' });
  await editor.setViewportSize({ width: 390, height: 844 });
  await editor.waitForFunction(() => document.querySelector('.site-header').getBoundingClientRect().top >= document.querySelector('.inline-editor-toolbar').getBoundingClientRect().bottom);
  await editor.screenshot({ path: 'outputs/publication-audit/editor-mobile.png' });
  assert.ok(await editor.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  const result = { anonymousVisitor: true, openPageRefresh: true, text: true, photo: true, theme: true, section: true, editableBadges: 7, removeAndRestoreBadge: true, mobileBadgeEditing: true, failedSavePreservesDraft: true, concurrentEditsPreserved: true, freshBrowser: true, errors };
  await writeFile('outputs/publication-audit/result.json', JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} finally {
  releaseSave?.();
  await browser.close();
}

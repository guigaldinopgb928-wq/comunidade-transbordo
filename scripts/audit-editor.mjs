import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.AUDIT_URL || "http://localhost:3001";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname)) throw new Error("Editor audit only runs against a local database.");
const browser = await chromium.launch({ headless: true, channel: "msedge" });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const original = (await (await context.request.get(`${base}/api/editor/config`)).json()).config;
const changed = [];
let loggedIn = false;
try {
  await page.goto(`${base}/editor`);
  await page.locator('input[name="email"]').waitFor();
  assert.equal(await page.locator('input[name="email"]').inputValue(), "");
  await page.locator('input[name="email"]').fill(process.env.EDITOR_TEST_EMAIL ?? "");
  await page.locator('input[name="password"]').fill(process.env.EDITOR_TEST_PASSWORD ?? "");
  await page.getByRole("button", { name: "Entrar e editar", exact: true }).click();
  await page.locator(".inline-editor-toolbar").waitFor();
  loggedIn = true;
  const sections = page.locator(".site-shell > section");
  for (let i = 0; i < await sections.count(); i++) {
    const section = sections.nth(i);
    if (!await section.isVisible()) continue;
    const text = section.locator('[contenteditable="true"]:visible').first();
    if (!await text.count()) continue;
    const label = await text.getAttribute("aria-label");
    const current = await text.innerText();
    await text.fill(`${current} [teste]`);
    await text.press("Tab");
    changed.push({ section: await section.getAttribute("class"), text: label });
    const file = section.locator('input[type="file"]').first();
    if (await file.count()) {
      await file.setInputFiles("public/transbordo/lidiane-santos.jpeg");
      await section.locator('img[src^="data:image/jpeg"]').first().waitFor();
      changed[changed.length - 1].photo = true;
    }
  }
  const buttonText = page.locator('.hero-actions [contenteditable="true"]').first();
  await buttonText.fill("Inscrição de teste");
  await buttonText.press("Tab");
  const icon = page.locator(".editable-icon-shell").first();
  const beforeIcon = await icon.innerHTML();
  await icon.click();
  assert.notEqual(await icon.innerHTML(), beforeIcon);
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  await page.getByLabel("Pink principal", { exact: true }).fill("#e01787");
  await page.getByLabel("Comunidade", { exact: true }).uncheck();
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#comunidade").isVisible(), false);
  await page.getByRole("button", { name: "Salvar e publicar", exact: true }).click();
  await page.locator(".inline-editor-saved").waitFor();
  const saved = (await (await context.request.get(`${base}/api/editor/config`)).json()).config;
  assert.equal(saved.theme.primaryPink, "#e01787");
  assert.equal(saved.sections.community, false);
  assert.equal(saved.content["cta.primary"], "Inscrição de teste");
  await page.reload();
  await page.locator(".inline-editor-toolbar").waitFor();
  assert.equal(await page.locator("#comunidade").isVisible(), false);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Ajustes", exact: true }).click();
  assert.ok(await page.getByRole("heading", { name: "Acessos e checkout" }).count());
  await page.getByRole("button", { name: "Atualizar métricas", exact: true }).click();
  await page.keyboard.press("Escape");
  await mkdir("outputs/browser-audit", { recursive: true });
  await page.screenshot({ path: "outputs/browser-audit/390-editor.png" });
  const fresh = await browser.newContext();
  const visitor = await fresh.newPage();
  await visitor.goto(`${base}/editor`);
  await visitor.locator('input[name="email"]').waitFor();
  assert.equal(await visitor.locator('input[name="email"]').inputValue(), "");
  await fresh.close();
  assert.deepEqual(errors, []);
  await writeFile("outputs/browser-audit/editor-results.json", JSON.stringify({ changed, button: true, icon: true, theme: true, sections: true, persistence: true, isolatedEmail: true, errors }, null, 2));
  console.log(JSON.stringify({ editedSections: changed.length, editedPhotos: changed.filter((s) => s.photo).length, saved: true, errors }));
} finally {
  if (loggedIn) {
    const response = await context.request.put(`${base}/api/editor/config`, { data: { config: original } });
    if (!response.ok()) console.error("Could not restore the original local config", response.status());
  }
  await browser.close();
}

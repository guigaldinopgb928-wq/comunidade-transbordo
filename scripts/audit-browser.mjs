import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { auditRenderedContrast } from "./readability.mjs";
import { copyContract, removedCopy, normalizeCopy } from "./copy-contract.mjs";
const axe = createRequire(import.meta.url)("axe-core");
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.AUDIT_URL || "http://localhost:3001";
const output = process.env.AUDIT_OUTPUT || "outputs/browser-audit";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: "msedge" });
const errors = [];
const results = [];
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of process.env.AUDIT_WIDTHS?.split(",").map(Number) || [320, 375, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base, { waitUntil: "networkidle" });
    for (const { section, texts } of copyContract) {
      const copy = (await page.locator(section).textContent()).replace(/\s+/g, " ");
      for (const text of texts) assert.ok(copy.includes(text), `${section}: ${text}`);
    }
    const publicCopy = normalizeCopy(await page.locator('main').innerText());
    for (const text of removedCopy) assert.ok(!publicCopy.includes(normalizeCopy(text)), `Old copy: ${text}`);
    assert.equal(await page.locator('.supporter-card').count(), 9);
    assert.equal(await page.locator('.stage-card').count(), 7);
    for (const status of await page.locator('.stage-card .status').allTextContents()) assert.equal(status, "Convidada especial");
    for (const phrase of ["Honrando histórias que inspiram.", "Duas mulheres, um propósito: transbordar e transformar vidas."]) {
      assert.equal(publicCopy.split(normalizeCopy(phrase)).length - 1, 1, `Duplicated copy: ${phrase}`);
    }
    assert.equal(await page.locator('img[src*="momento-setembro-grupo"], img[src*="apoio-bem-casadinhos"]').count(), 0);
    assert.equal(await page.locator('.journey-gallery-section, .inside-collage, .story-collage > span').count(), 0);
    assert.equal(await page.locator('.inside-section').count(), 1);
    assert.equal(await page.locator('.inside-section .inside-tile').count(), 12);
    assert.equal(await page.locator('.inside-section img[src$="inside-conexao-outubro-2026.jpeg"]').count(), 1);
    assert.equal(await page.locator('.inside-section img[src$="inside-07.jpeg"]').count(), 0);
    assert.equal(await page.locator('.story-collage img[src$="comunidade-grupo-atualizado.jpeg"]').count(), 1);
    assert.equal(await page.locator('[data-moment="0"] img[src$="primeiro-encontro-transbordo.jpeg"]').count(), 1);
    assert.equal(await page.locator('[data-moment="july"] img[src$="momento-julho-atualizado.jpeg"]').count(), 1);
    assert.equal(await page.locator('.inside-section img[src$="inside-rancho-polparia.jpeg"]').count(), 0);
    assert.equal(await page.locator('.impact-visual img[src$="inside-rancho-polparia.jpeg"]').count(), 1);
    assert.equal(await page.locator('.impact-visual img[src$="registro-mesa-afeto.jpg"], [data-moment="0"] img[src$="comunidade-grupo-atualizado.jpeg"]').count(), 0);
    assert.equal(await page.locator('.impact-note').count(), 0);
    assert.equal(await page.locator('.hero').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(239, 23, 152)');
    assert.equal(await page.locator('.site-footer').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    assert.equal(await page.locator('.inside-section').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(246, 230, 236)');
    assert.equal(await page.locator('.experience-gallery, .experience-note').count(), 0);
    assert.equal(await page.locator('.pillar').count(), 3);
    assert.equal(await page.locator('.memory-card img[src="/transbordo/registro-crachas-transbordo.jpeg"]').count(), 1);
    assert.equal(await page.locator('.memory-card img[src="/transbordo/registro-trofeus-transbordo.jpeg"]').count(), 1);
    assert.equal(await page.locator('.memory-card img[src*="registro-mesa-afeto"], .memory-card img[src*="registro-brindes-cuidado"]').count(), 0);
    for (const text of ['Cada encontro fortalece', 'Um encontro gratuito', 'O encontro pode terminar. Mas a conexão continua.', 'Mais que encontros, conexões reais']) assert.ok(!publicCopy.includes(normalizeCopy(text)), `Removed repetition: ${text}`);
    assert.equal(await page.locator('.nav-cta').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(239, 23, 152)');
    assert.equal(await page.locator('.hero .button-primary').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(163, 0, 94)');
    assert.equal(await page.locator('.hero .button-link').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    if (width <= 1150) {
      const menu = page.locator('.mobile-menu');
      const toggle = menu.locator('summary');
      assert.ok((await page.locator('.site-header').boundingBox()).height <= 56, 'Compact mobile header');
      assert.equal(await page.locator('.nav-cta-mobile').isVisible(), true);
      assert.equal(await page.locator('.nav-cta-desktop').isVisible(), false);
      assert.equal(await menu.evaluate(el => el.open), false);
      await toggle.click();
      assert.equal(await menu.evaluate(el => el.open), true);
      for (const link of await menu.locator('a').all()) assert.ok((await link.boundingBox()).height >= 44, 'Mobile touch target');
      assert.equal(await menu.locator('a[href="/editor"]').isVisible(), true);
      assert.equal(await menu.locator('a[href*="meus-ingressos"]').isVisible(), true);
      if (width === 390) {
        await page.screenshot({ path: `${output}/390-menu-open.png` });
        await page.addScriptTag({ content: axe.source });
        const menuAudit = await page.evaluate(async () => window.axe.run('.site-header', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } }));
        assert.deepEqual(menuAudit.violations, [], 'Expanded mobile menu accessibility');
      }
      await toggle.press('Escape');
      assert.equal(await menu.evaluate(el => el.open), false);
      assert.equal(await toggle.evaluate(el => document.activeElement === el), true);
      await toggle.press('Enter');
      await menu.locator('a[href="#momentos"]').click();
      assert.equal(await menu.evaluate(el => el.open), false);
      assert.equal(new URL(page.url()).hash, '#momentos');
      await page.evaluate(() => window.scrollTo(0, 0));
      await toggle.click();
      await page.mouse.click(2, 180);
      assert.equal(await menu.evaluate(el => el.open), false);
    } else {
      assert.equal(await page.locator('.mobile-menu').isVisible(), false);
      assert.equal(await page.locator('.desktop-navigation').isVisible(), true);
    }
    for (const image of await page.locator('img:visible').all()) await image.scrollIntoViewIfNeeded();
    await page.evaluate(async () => {
      const height = Math.min(document.documentElement.scrollHeight, 80000);
      for (let y = 0; y < height; y += 700) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 35));
      }
      await document.fonts.ready;
      await Promise.all([...document.images].filter((img) => img.getBoundingClientRect().height > 0).map((img) => img.decode().catch(() => {})));
      window.scrollTo(0, 0);
    });
    const result = await page.evaluate(() => ({
      width: innerWidth, pageWidth: document.documentElement.scrollWidth,
      h1s: document.querySelectorAll("h1").length,
      failedImages: [...document.images].filter((img) => !img.naturalWidth).map((img) => img.getAttribute("src")),
      emptyAlts: [...document.images].filter((img) => !img.alt).map((img) => img.src),
      brokenAnchors: [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href")).filter((href) => href.length > 1 && !document.getElementById(href.slice(1))),
      fonts: [...document.fonts].map(font => ({ family: font.family.replaceAll('"', ''), status: font.status })),
      overflow: [...document.querySelectorAll("main *")].filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width && (rect.right > innerWidth + 2 || rect.left < -2) && getComputedStyle(el).position !== "absolute";
      }).slice(0, 30).map((el) => ({ tag: el.tagName, class: el.className, text: el.textContent.slice(0, 65) })),
      images: [...document.images].map((img) => ({ src: img.getAttribute("src"), w: img.naturalWidth, h: img.naturalHeight })),
      framing: [...document.querySelectorAll(".hero-brand-lockup, .moments-timeline .timeline-item:not(:first-child) img, .lidiane-portrait img")].filter((img) => img.getBoundingClientRect().width > 0).map((img) => {
        const rect = img.getBoundingClientRect();
        const expected = img.matches(".hero-brand-lockup") ? img.naturalWidth / img.naturalHeight : img.closest(".lidiane-portrait") ? 0.8 : 1;
        return { image: img.getAttribute("src"), ratio: rect.width / rect.height, expected };
      }),
    }));
    results.push(result);
    assert.equal(result.pageWidth, width, `Page overflow at ${width}px`);
    assert.equal(result.h1s, 1);
    assert.deepEqual(result.failedImages, []);
    assert.deepEqual(result.brokenAnchors, []);
    for (const family of ['Cormorant Garamond', 'Montserrat']) assert.ok(result.fonts.some(font => font.family === family && font.status === 'loaded'), `Local font loaded: ${family}`);
    for (const frame of result.framing) assert.ok(Math.abs(frame.ratio - frame.expected) < 0.03, `Distorted image at ${width}px: ${frame.image}`);
    if ([390, 1440].includes(width)) {
      await page.addScriptTag({ content: axe.source });
      const audit = await page.evaluate(async () => window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } }));
      result.accessibility = audit.violations.map(({ id, impact, nodes }) => ({ id, impact, nodes: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) }));
      result.renderedContrast = await auditRenderedContrast(page);
      result.copy = await page.locator('main').innerText();
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `${output}/${width}-top.png` });
    if ([390, 1440].includes(width)) {
      await page.screenshot({ path: `${output}/${width}-full.png`, fullPage: true });
      for (const selector of [".manifesto-section", ".memory-section", ".proof-section", ".essence-section", ".moments-section", ".stage-section", ".lidiane-section", ".inside-gallery-section", ".impact-section", ".experience-section", ".final-section", ".site-footer"]) {
        const locator = page.locator(selector);
        if (await locator.count()) await locator.screenshot({ path: `${output}/${width}-${selector.slice(1)}.png`, style: ".site-header, .floating-whatsapp, .skip-link { visibility: hidden !important; }" });
      }
    }
    console.log(JSON.stringify({ width, pageWidth: result.pageWidth, broken: result.failedImages, overflow: result.overflow.length }));
  }
  await writeFile(`${output}/results.json`, JSON.stringify({ errors, results }, null, 2));
  assert.deepEqual(errors, []);
  for (const result of results) if (result.accessibility) assert.deepEqual(result.accessibility, [], `Accessibility violations at ${result.width}px`);
  for (const result of results) if (result.renderedContrast) {
    assert.deepEqual(result.renderedContrast.failures, [], `Rendered contrast at ${result.width}px`);
    for (const text of ["NOSSA ESSÊNCIA EM MOVIMENTO", "Precisa ocupar o seu lugar.", "Honrando histórias que inspiram.", "16/09/2026", "INSIDE TRANSBORDO"]) assert.ok(result.copy.includes(text), text);
  }
} finally { await browser.close(); }

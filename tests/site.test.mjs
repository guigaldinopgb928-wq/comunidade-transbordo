import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { copyContract, removedCopy, normalizeCopy } from "../scripts/copy-contract.mjs";
import worker from "../dist/server/index.js";

const origin = "https://transbordo.test";
const schema = await readFile(new URL("../drizzle/0000_site_editor_content.sql", import.meta.url), "utf8");
// Real SQLite validates the D1 queries, including concurrent counters.
function fixture(overrides = {}) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(schema);
  const DB = { prepare(sql) {
    const statement = sqlite.prepare(sql);
    const bound = (args) => ({ bind: (...values) => bound(values), first: async () => statement.get(...args) ?? null, run: async () => ({ success: true, meta: statement.run(...args) }) });
    return bound([]);
  } };
  const pending = [];
  const env = { DB, ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) }, EDITOR_ALLOWED_EMAILS: "editor@example.com", EDITOR_PASSWORD: "test-only-password", ...overrides };
  const request = (path, options = {}) => worker.fetch(new Request(origin + path, options), env, { waitUntil: (promise) => pending.push(promise), passThroughOnException() {} });
  return { sqlite, request, flush: () => Promise.all(pending) };
}
async function login(f) {
  const response = await f.request("/api/editor/login", { method: "POST", headers: { "content-type": "application/json", origin }, body: JSON.stringify({ email: "editor@example.com", password: "test-only-password" }) });
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/);
  return cookie.split(";")[0];
}
test("public HTML: content, one H1, seven speakers, SEO and image files", async () => {
  const f = fixture();
  const response = await f.request("/", { headers: { accept: "text/html" } });
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  for (const text of ["Conheça a Comunidade Transbordo", "INSIDE TRANSBORDO", "Lidiane Santos", "Pequenas ações, grandes transformações", "09/08", "23/09", "17/06", "Você não precisa enfrentar tudo sozinha"]) assert.ok(html.includes(text), text);
  assert.equal((html.match(/class="stage-card"/g) ?? []).length, 7);
  for (const { texts } of copyContract) for (const text of texts) assert.ok(html.includes(text), text);
  for (const text of removedCopy) assert.ok(!normalizeCopy(html).includes(normalizeCopy(text)), `Old copy: ${text}`);
  assert.equal((html.match(/class="supporter-card"/g) ?? []).length, 9);
  assert.doesNotMatch(html, /apoio-bem-casadinhos/);
  assert.doesNotMatch(html, /Mulheres reais\. Histórias que inspiram\.|A comunidade cresceu em capítulos claros\.|INSIGHTS/);
  assert.doesNotMatch(html, /src="[^"]*momento-setembro-grupo\.jpeg/);
  assert.doesNotMatch(html, /name="robots" content="[^"]*noindex/);
  for (const pattern of [/rel="canonical"/, /property="og:image"/, /application\/ld\+json/]) assert.match(html, pattern);
  for (const image of html.match(/<img\b[^>]*>/g) ?? []) {
    assert.match(image, /alt="[^"]*"/);
    const src = /src="([^"]+)"/.exec(image)?.[1];
    if (src?.startsWith("/")) await access(new URL(`../public${src}`, import.meta.url));
  }
  f.sqlite.close();
});
test("editor HTML: noindex and no prefilled credentials", async () => {
  const f = fixture();
  const html = await (await f.request("/editor", { headers: { accept: "text/html" } })).text();
  assert.match(html, /name="robots" content="[^"]*noindex/);
  assert.doesNotMatch(html, /value="editor@example/);
  f.sqlite.close();
});
test("auth: unauthorized requests, malformed cookies, invalid input and CSRF", async () => {
  const f = fixture();
  assert.equal((await f.request("/api/editor/analytics")).status, 401);
  assert.equal((await f.request("/api/editor/config", { method: "PUT", body: "{}" })).status, 401);
  const malformed = await f.request("/api/editor/session", { headers: { cookie: "transbordo_editor=%E0%A4%A" } });
  assert.equal((await malformed.json()).authenticated, false);
  assert.equal((await f.request("/api/editor/login", { method: "POST", body: "null" })).status, 400);
  assert.equal((await f.request("/api/editor/login", { method: "POST", body: '{"password":"wrong"}' })).status, 401);
  assert.equal((await f.request("/api/editor/login", { method: "POST", headers: { origin: "https://unrelated.test" }, body: "{}" })).status, 403);
  f.sqlite.close();
});
test("editor: normalize fields, persist edits, bound body size, keep signing key private", async () => {
  const f = fixture();
  const cookie = await login(f);
  const headers = { cookie, origin, "content-type": "application/json" };
  const result = await f.request("/api/editor/config", { method: "PUT", headers, body: JSON.stringify({ config: {
    theme: { primaryPink: "bad-css" }, hero: { titleLines: [42] }, content: { "sample.text": "Texto alterado", wrong: {} },
    extraImages: { bad: "javascript:alert(1)", good: "/transbordo/lidiane-santos.jpeg" }, event: { ticketUrl: "javascript:alert(1)" }, sections: { stage: false },
  } }) });
  assert.equal(result.status, 200);
  const config = (await result.json()).config;
  assert.equal(config.theme.primaryPink, "#EF1798");
  assert.equal(typeof config.hero.titleLines[0], "string");
  assert.equal(config.content["sample.text"], "Texto alterado");
  assert.equal(config.content.wrong, undefined);
  assert.equal(config.extraImages.bad, undefined);
  assert.equal(config.sections.stage, false);
  assert.match(config.event.ticketUrl, /^https:\/\/www.sympla.com.br\//);
  const key = f.sqlite.prepare("select value from site_editor_content where key='editor-session-secret'").get().value;
  assert.ok(key.length >= 40);
  assert.ok(!(await (await f.request("/api/editor/config")).text()).includes(key));
  assert.equal((await (await f.request("/api/editor/session", { headers: { cookie } })).json()).authenticated, true);
  assert.equal((await f.request("/api/editor/config", { method: "PUT", headers, body: "null" })).status, 400);
  assert.equal((await f.request("/api/editor/config", { method: "PUT", headers, body: JSON.stringify({ config: { content: { large: "a".repeat(2_000_001) } } }) })).status, 413);
  f.sqlite.close();
});
test("palette: migrate the old preset and preserve custom colors", async () => {
  const f = fixture();
  const cookie = await login(f);
  const save = async (theme) => (await (await f.request("/api/editor/config", { method: "PUT", headers: { cookie, origin }, body: JSON.stringify({ config: { theme } }) })).json()).config.theme;
  assert.equal((await save({ primaryPink: "#f01498", deepPink: "#8f005d", gold: "#ff4eb8", background: "#fff7fb", ink: "#211920" })).gold, "#C9A35A");
  assert.equal((await save({ primaryPink: "#ff2266" })).primaryPink, "#ff2266");
  assert.equal((await save({ primaryPink: "#ef1798", deepPink: "#c2187a", gold: "#c9a35a", background: "#f8f4ef", ink: "#3b332f" })).deepPink, "#A3005E");
  assert.equal((await save({ primaryPink: "#ef1798", deepPink: "#3b332f", gold: "#c9a35a", background: "#f8f4ef", ink: "#3b332f" })).background, "#EF1798");
  f.sqlite.close();
});
test("analytics: concurrent counts and correct checkout destination", async () => {
  const f = fixture();
  const cookie = await login(f);
  await Promise.all(Array.from({ length: 25 }, () => f.request("/api/analytics/view", { method: "POST" })));
  const responses = await Promise.all(Array.from({ length: 12 }, () => f.request("/checkout")));
  await f.flush();
  assert.ok(responses.every((r) => r.status === 302 && r.headers.get("location").includes("sympla.com.br/evento/")));
  const counts = (await (await f.request("/api/editor/analytics", { headers: { cookie } })).json()).analytics;
  assert.equal(counts.pageViews, 25);
  assert.equal(counts.checkoutClicks, 12);
  f.sqlite.close();
});
test("auth: rate limit repeated login attempts", async () => {
  const f = fixture();
  for (let i = 0; i < 10; i++) assert.equal((await f.request("/api/editor/login", { method: "POST", body: "{}" })).status, 401);
  const response = await f.request("/api/editor/login", { method: "POST", body: "{}" });
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "900");
  f.sqlite.close();
});

test("auth: only the configured secret password is accepted", async () => {
  const password = crypto.randomUUID();
  const f = fixture({ EDITOR_PASSWORD: password });
  const attempt = (candidate) => f.request("/api/editor/login", { method: "POST", headers: { origin }, body: JSON.stringify({ email: "editor@example.com", password: candidate }) });
  assert.equal((await attempt("test-only-password")).status, 401);
  assert.equal((await attempt(password)).status, 200);
  f.sqlite.close();
});
test("storage failure is explicit, but checkout remains available", async () => {
  const f = fixture();
  f.sqlite.close();
  assert.equal((await f.request("/api/editor/config")).status, 503);
  assert.equal((await f.request("/api/analytics/view", { method: "POST" })).status, 503);
  assert.equal((await f.request("/checkout")).status, 302);
  await f.flush();
});

test("public routes reject unused Server Actions and HEAD does not count as a click", async () => {
  const f = fixture();
  assert.equal((await f.request("/", { method: "POST", headers: { "next-action": "unknown" }, body: "{}" })).status, 405);
  assert.equal((await f.request("/editor", { method: "POST", body: "{}" })).status, 405);
  assert.equal((await f.request("/checkout", { method: "HEAD" })).status, 302);
  await f.flush();
  const row = f.sqlite.prepare("select value from site_editor_content where key='analytics'").get();
  assert.equal(row, undefined);
  f.sqlite.close();
});

test("auth: login stays closed when EDITOR_PASSWORD is not configured", async () => {
  const f = fixture({ EDITOR_PASSWORD: undefined });
  const response = await f.request("/api/editor/login", { method: "POST", headers: { origin }, body: JSON.stringify({ email: "editor@example.com", password: "" }) });
  assert.equal(response.status, 401);
  f.sqlite.close();
});

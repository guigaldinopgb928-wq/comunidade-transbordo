import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultEditorConfig } from '../app/editor-config.ts';
import { publishConfig, readPublishedConfig, sameConfig } from '../app/editor-publication.ts';

const ok = (config) => Response.json({ ok: true, config });

test('publication confirms every field through an anonymous uncached read', async () => {
  const config = structuredClone(defaultEditorConfig);
  config.content = { 'cta.primary': 'Quero participar', 'hero.icon': 'heart' };
  config.extraImages = { 'inside.0.image': 'data:image/jpeg;base64,YWJj' };
  config.sections.community = false;
  config.theme.primaryPink = '#EF1899';
  const calls = [];
  await publishConfig(config, async (url, init) => {
    calls.push({ url, init });
    return ok(config);
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].init.method, 'PUT');
  assert.equal(calls[0].init.credentials, 'include');
  assert.deepEqual(JSON.parse(calls[0].init.body), { config });
  assert.equal(calls[1].init.credentials, 'omit');
  for (const call of calls) assert.equal(call.init.cache, 'no-store');
});

test('object key order does not make a publication fail', () => {
  assert.ok(sameConfig({ a: 1, b: { c: ['x', 'y'], d: false } }, { b: { d: false, c: ['x', 'y'] }, a: 1 }));
  assert.ok(!sameConfig(['x', 'y'], ['y', 'x']));
});

test('never reports success when the server drops texts or photos', async () => {
  const config = { ...defaultEditorConfig, content: { title: 'Novo texto' }, extraImages: { photo: '/new.jpeg' } };
  await assert.rejects(publishConfig(config, async () => ok(defaultEditorConfig)), /não preservou/);
});

test('detects stale public data or a conflicting publication', async () => {
  let call = 0;
  await assert.rejects(publishConfig(defaultEditorConfig, async () => ok(++call === 1 ? defaultEditorConfig : {})), /conteúdo público mudou/);
});

test('rejects success-looking malformed or error responses', async () => {
  for (const data of [{}, { ok: false, config: {} }, { ok: true, config: null }, { ok: true, config: [] }]) {
    await assert.rejects(readPublishedConfig(undefined, async () => Response.json(data)), /não confirmou/);
  }
});

test('session expiration, photo size and server failures remain errors', async () => {
  for (const [status, message] of [[401, /sessão expirou/], [413, /limite/], [503, /não foi possível/i]]) {
    await assert.rejects(publishConfig(defaultEditorConfig, async () => new Response('', { status })), message);
  }
});

test('checks UTF-8 payload size before sending and preserves the caller draft', async () => {
  const config = { ...defaultEditorConfig, content: { large: 'á'.repeat(1_000_001) } };
  await assert.rejects(publishConfig(config, async () => { throw new Error('must not send'); }), /limite/);
  assert.equal(config.content.large.length, 1_000_001);
});

test('public reads are cancellable on unmount', async () => {
  const controller = new AbortController();
  const result = readPublishedConfig(controller.signal, async (_url, init) => new Promise((resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
  }));
  controller.abort();
  await assert.rejects(result, { name: 'AbortError' });
});

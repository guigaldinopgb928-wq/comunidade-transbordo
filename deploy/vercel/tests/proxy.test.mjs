import test from 'node:test';
import assert from 'node:assert/strict';

const origin = 'https://comunidadetransbordo.com.br';
const upstream = 'https://backend.example.test';
process.env.TRANSBORDO_BACKEND_URL = upstream;
const { proxyRequest } = await import('../lib/backend-proxy.mjs');
const noFetch = () => { throw new Error('Must not access backend'); };

test('only exposes the known API routes and methods', async () => {
  assert.equal((await proxyRequest(new Request(`${origin}/api/secret`), noFetch)).status, 404);
  assert.equal((await proxyRequest(new Request(`${origin}/api/editor/config`, { method: 'DELETE' }), noFetch)).status, 405);
});

test('blocks cross-site mutation before forwarding', async () => {
  const request = new Request(`${origin}/api/editor/config`, {
    method: 'PUT', headers: { origin: 'https://attacker.example', 'content-type': 'application/json' }, body: '{}',
  });
  assert.equal((await proxyRequest(request, noFetch)).status, 403);
  const noOrigin = new Request(`${origin}/api/editor/logout`, { method: 'POST', headers: { 'sec-fetch-site': 'cross-site' } });
  assert.equal((await proxyRequest(noOrigin, noFetch)).status, 403);
});

test('refuses form data and oversized login requests', async () => {
  const form = new Request(`${origin}/api/editor/login`, { method: 'POST', body: 'email=x&password=y' });
  assert.equal((await proxyRequest(form, noFetch)).status, 415);
  const big = new Request(`${origin}/api/editor/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'x'.repeat(5000) });
  assert.equal((await proxyRequest(big, noFetch)).status, 413);
});

test('forwards only the editor cookie, strips query parameters and disables caching', async () => {
  const response = await proxyRequest(new Request(`${origin}/api/editor/session?secret=unused`, {
    headers: { cookie: 'other=private; transbordo_editor=abc.xyz; unrelated=123', authorization: 'Bearer unrelated' },
  }), async (url, init) => {
    assert.equal(String(url), `${upstream}/api/editor/session`);
    assert.equal(init.headers.get('cookie'), 'transbordo_editor=abc.xyz');
    assert.equal(init.headers.get('authorization'), null);
    assert.equal(init.cache, 'no-store');
    assert.equal(init.redirect, 'manual');
    return Response.json({ ok: true, authenticated: true });
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('preserves login response and secure cookie on the new domain', async () => {
  const data = JSON.stringify({ email: 'test@example.com', password: 'test-only' });
  const response = await proxyRequest(new Request(`${origin}/api/editor/login`, {
    method: 'POST', body: data, headers: { origin, 'content-type': 'application/json' },
  }), async (url, init) => {
    assert.equal(init.headers.get('origin'), upstream);
    assert.equal(init.body.toString(), data);
    return Response.json({ ok: true }, { headers: { 'set-cookie': 'transbordo_editor=signed; Path=/; Domain=old.example; HttpOnly; Secure; SameSite=Lax' } });
  });
  assert.equal(response.headers.get('set-cookie'), 'transbordo_editor=signed; Path=/; HttpOnly; Secure; SameSite=Lax');
});

test('preserves authentication errors and rate limits', async () => {
  const response = await proxyRequest(new Request(`${origin}/api/editor/analytics`), async () => Response.json({ ok: false }, { status: 429, headers: { 'retry-after': '900' } }));
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '900');
});

test('allows an empty POST stream for logout without a content-type', async () => {
  const body = new ReadableStream({ start(controller) { controller.close(); } });
  const response = await proxyRequest(new Request(`${origin}/api/editor/logout`, {
    method: 'POST', body, duplex: 'half', headers: { origin, 'content-length': '0' },
  }), async (url, init) => {
    assert.equal(init.body.byteLength, 0);
    return Response.json({ ok: true }, { headers: { 'set-cookie': 'transbordo_editor=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' } });
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie'), /Max-Age=0/);
});

test('backend failure is explicit, and checkout remains reachable', async () => {
  assert.equal((await proxyRequest(new Request(`${origin}/api/editor/config`), async () => { throw new Error('offline'); })).status, 503);
  assert.equal((await proxyRequest(new Request(`${origin}/api/editor/config`), async () => new Response('<html>login</html>'))).status, 503);
  const checkout = await proxyRequest(new Request(`${origin}/checkout`), async () => { throw new Error('offline'); });
  assert.equal(checkout.status, 302);
  assert.match(checkout.headers.get('location'), /^https:\/\/www.sympla.com.br\/evento\//);
});

test('checkout HEAD does not become a GET or accept unsafe redirects', async () => {
  const response = await proxyRequest(new Request(`${origin}/checkout`, { method: 'HEAD' }), async (url, init) => {
    assert.equal(init.method, 'HEAD');
    return new Response(null, { status: 302, headers: { location: 'javascript:alert(1)' } });
  });
  assert.match(response.headers.get('location'), /^https:\/\/www.sympla.com.br/);
});

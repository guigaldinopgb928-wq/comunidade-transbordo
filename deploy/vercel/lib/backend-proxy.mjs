// Keep the existing D1 data authoritative while moving the public frontend.
// Endereço do backend do editor, definido no ambiente de deploy.
const BACKEND = process.env.TRANSBORDO_BACKEND_URL ?? 'https://backend.invalid';
const TICKET = 'https://www.sympla.com.br/evento/2-encontro-transbordo-alquimia-feminina/3585786';
const ROUTES = new Map([
  ['/api/editor/config', ['GET', 'PUT']],
  ['/api/editor/session', ['GET']],
  ['/api/editor/login', ['POST']],
  ['/api/editor/logout', ['POST']],
  ['/api/editor/analytics', ['GET']],
  ['/api/analytics/view', ['POST']],
  ['/checkout', ['GET', 'HEAD']],
]);

function error(status, message) {
  return Response.json({ ok: false, error: message }, {
    status,
    headers: { 'cache-control': 'no-store' },
  });
}

async function readBody(request, limit) {
  if (Number(request.headers.get('content-length')) > limit) throw new RangeError('Body limit');
  const reader = request.body?.getReader();
  if (!reader) return undefined;
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new RangeError('Body limit');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function proxyRequest(request, fetcher = fetch) {
  const url = new URL(request.url);
  const methods = ROUTES.get(url.pathname);
  if (!methods) return error(404, 'Rota nao encontrada.');
  if (!methods.includes(request.method)) return error(405, 'Metodo nao permitido.');

  const mutation = !['GET', 'HEAD'].includes(request.method);
  // Validate the browser origin before translating it to the upstream origin.
  if (mutation) {
    const origin = request.headers.get('origin');
    if ((origin && origin !== url.origin) || request.headers.get('sec-fetch-site') === 'cross-site') {
      return error(403, 'Origem invalida.');
    }
  }

  let body;
  try {
    if (mutation) body = await readBody(request, url.pathname === '/api/editor/config' ? 2_000_000 : 4096);
  } catch {
    return error(413, 'Conteudo grande demais.');
  }
  if (body?.byteLength && !request.headers.get('content-type')?.startsWith('application/json')) {
    return error(415, 'Envie dados em JSON.');
  }

  const headers = new Headers({ accept: 'application/json' });
  const cookie = request.headers.get('cookie')?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith('transbordo_editor='));
  if (cookie && cookie.length < 4096) headers.set('cookie', cookie);
  if (mutation) {
    headers.set('origin', BACKEND);
    headers.set('content-type', 'application/json');
  }

  try {
    const upstream = await fetcher(new URL(url.pathname, BACKEND), {
      method: request.method,
      headers,
      body,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
    if (url.pathname === '/checkout') {
      const location = upstream.headers.get('location');
      const target = location ? new URL(location) : null;
      if (target?.protocol === 'https:' && !target.username && !target.password && upstream.status >= 300 && upstream.status < 400) {
        return new Response(null, { status: 302, headers: { location: target.href, 'cache-control': 'no-store' } });
      }
      return new Response(null, { status: 302, headers: { location: TICKET, 'cache-control': 'no-store' } });
    }
    if (!upstream.headers.get('content-type')?.includes('application/json')) {
      return error(503, 'O editor esta temporariamente indisponivel. Tente novamente.');
    }
    const output = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    const session = upstream.headers.get('set-cookie');
    if (session?.startsWith('transbordo_editor=')) {
      output.set('set-cookie', session.replace(/;\s*domain=[^;]+/ig, ''));
    }
    const retry = upstream.headers.get('retry-after');
    if (retry) output.set('retry-after', retry);
    return new Response(upstream.body, { status: upstream.status, headers: output });
  } catch {
    if (url.pathname === '/checkout') {
      return new Response(null, { status: 302, headers: { location: TICKET, 'cache-control': 'no-store' } });
    }
    return error(503, 'O editor esta temporariamente indisponivel. Tente novamente.');
  }
}

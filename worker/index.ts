/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import { mergeEditorConfig } from "../app/editor-config";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  EDITOR_SESSION_SECRET?: string;
  EDITOR_PASSWORD?: string;
  EDITOR_ALLOWED_EMAILS?: string;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const EDITOR_COOKIE = "transbordo_editor";
const EDITOR_CONFIG_KEY = "home";
const ANALYTICS_KEY = "analytics";
// Credenciais do editor vêm de segredos do servidor (EDITOR_ALLOWED_EMAILS, EDITOR_PASSWORD).
function editorAllowedEmails(env: Env) {
  return new Set((env.EDITOR_ALLOWED_EMAILS ?? "").split(",").map(normalizeEmail).filter(Boolean));
}
const MAX_CONFIG_SIZE = 2_000_000;
const DEFAULT_TICKET_URL = "https://www.sympla.com.br/evento/2-encontro-transbordo-alquimia-feminina/3585786";

type AnalyticsCounts = {
  pageViews: number;
  checkoutClicks: number;
  updatedAt: number | null;
};

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...(init.headers ?? {}),
    },
  });
}

function parseCookies(request: Request) {
  const header = request.headers.get("cookie") ?? "";
  return Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const index = part.indexOf("=");
        if (index === -1) {
          return [part, ""];
        }
        try {
          return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
        } catch {
          return [part.slice(0, index), ""];
        }
      }),
  );
}

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return atob(padded);
}

async function getSecret(env: Env) {
  if (env.EDITOR_SESSION_SECRET) return env.EDITOR_SESSION_SECRET;
  const key = "editor-session-secret";
  let row = await env.DB.prepare("select value from site_editor_content where key = ?")
    .bind(key).first<{ value: string }>();
  if (!row) {
    const secret = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    // D1 resolves concurrent first logins to one private, durable signing key.
    await env.DB.prepare("insert into site_editor_content (key, value, updated_at) values (?, ?, ?) on conflict(key) do nothing")
      .bind(key, secret, Date.now()).run();
    row = await env.DB.prepare("select value from site_editor_content where key = ?")
      .bind(key).first<{ value: string }>();
  }
  if (!row?.value) throw new Error("Editor signing key unavailable");
  return row.value;
}

async function signPayload(payload: string, secret: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return toBase64Url(new Uint8Array(signature));
}

async function createEditorToken(email: string, env: Env) {
  const payload = toBase64Url(
    new TextEncoder().encode(
      JSON.stringify({
        email,
        exp: Date.now() + 1000 * 60 * 60 * 18,
      }),
    ),
  );
  const signature = await signPayload(payload, await getSecret(env));
  return `${payload}.${signature}`;
}

async function verifyEditorToken(token: string | undefined, env: Env) {
  if (!token || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) || token.length > 2048) {
    return null;
  }

  try {
    const [payload, signature] = token.split(".");
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(await getSecret(env)), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("HMAC", key, Uint8Array.from(fromBase64Url(signature), (char) => char.charCodeAt(0)), new TextEncoder().encode(payload));
    if (!valid) return null;
    const session = JSON.parse(fromBase64Url(payload)) as { email?: string; exp?: number };
    if (!session.email || !editorAllowedEmails(env).has(session.email) || typeof session.exp !== "number" || !Number.isFinite(session.exp) || session.exp < Date.now()) {
      return null;
    }
    return session.email;
  } catch {
    return null;
  }
}

function normalizeEmail(value: unknown) {
  return String(value ?? "").trim().toLowerCase();
}

function isEditableConfig(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getTicketUrl(config: unknown) {
  if (
    isEditableConfig(config) &&
    isEditableConfig(config.event) &&
    typeof config.event.ticketUrl === "string" &&
    config.event.ticketUrl.startsWith("https://")
  ) {
    try {
      const parsed = new URL(config.event.ticketUrl);
      if (parsed.protocol === "https:" && !parsed.username && !parsed.password) return parsed.href;
    } catch {
      return DEFAULT_TICKET_URL;
    }
  }

  return DEFAULT_TICKET_URL;
}

function normalizeAnalytics(value: unknown): AnalyticsCounts {
  if (!isEditableConfig(value)) {
    return { pageViews: 0, checkoutClicks: 0, updatedAt: null };
  }

  return {
    pageViews: Number.isFinite(Number(value.pageViews)) ? Number(value.pageViews) : 0,
    checkoutClicks: Number.isFinite(Number(value.checkoutClicks)) ? Number(value.checkoutClicks) : 0,
    updatedAt: Number.isFinite(Number(value.updatedAt)) ? Number(value.updatedAt) : null,
  };
}

async function readEditorConfig(env: Env) {
  const row = await env.DB.prepare("select value from site_editor_content where key = ?")
    .bind(EDITOR_CONFIG_KEY).first<{ value: string }>();
  return row?.value ? JSON.parse(row.value) : {};
}

async function saveEditorConfig(env: Env, value: unknown) {
  const serialized = JSON.stringify(value);
  if (serialized.length > MAX_CONFIG_SIZE) {
    return jsonResponse({ ok: false, error: "Configuração grande demais." }, { status: 413 });
  }

  await env.DB.prepare(
    `insert into site_editor_content (key, value, updated_at)
     values (?, ?, ?)
     on conflict(key) do update set value = excluded.value, updated_at = excluded.updated_at`,
  )
    .bind(EDITOR_CONFIG_KEY, serialized, Date.now())
    .run();

  return jsonResponse({ ok: true, config: value });
}

async function readAnalytics(env: Env): Promise<AnalyticsCounts> {
  const row = await env.DB.prepare("select value from site_editor_content where key = ?")
    .bind(ANALYTICS_KEY).first<{ value: string }>();
  return normalizeAnalytics(row?.value ? JSON.parse(row.value) : {});
}

async function incrementAnalytics(env: Env, field: "pageViews" | "checkoutClicks") {
  const now = Date.now();
  const path = `$.${field}`;
  const initial = { pageViews: 0, checkoutClicks: 0, [field]: 1, updatedAt: now };
  await env.DB.prepare(`insert into site_editor_content (key, value, updated_at) values (?, ?, ?)
    on conflict(key) do update set value = json_set(site_editor_content.value, ?,
    coalesce(json_extract(site_editor_content.value, ?), 0) + 1, '$.updatedAt', ?), updated_at = ?`)
    .bind(ANALYTICS_KEY, JSON.stringify(initial), now, path, path, now, now).run();
}

async function readBody(request: Request, limit: number): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > limit) throw new Error("Payload too large");
  const reader = request.body?.getReader();
  if (!reader) return {};
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new Error("Payload too large");
    }
    chunks.push(chunk.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function loginAllowed(request: Request, env: Env) {
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  const bucket = Math.floor(Date.now() / 900_000);
  const hash = await signPayload(ip, await getSecret(env));
  const key = `login-rate:${bucket}:${hash}`;
  const now = Date.now();
  await env.DB.prepare("delete from site_editor_content where key like 'login-rate:%' and updated_at < ?").bind(now - 1_800_000).run();
  const result = await env.DB.prepare(`insert into site_editor_content (key, value, updated_at) values (?, '1', ?)
    on conflict(key) do update set value = cast(cast(value as integer) + 1 as text), updated_at = excluded.updated_at returning value`)
    .bind(key, now).first<{ value: string }>();
  return Number(result?.value ?? 100) <= 10;
}

async function handleEditorApi(request: Request, env: Env) {
  const url = new URL(request.url);

  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) return jsonResponse({ ok: false, error: "Origem inválida." }, { status: 403 });
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }

  if (url.pathname === "/api/editor/config" && request.method === "GET") {
    return jsonResponse({ ok: true, config: await readEditorConfig(env) });
  }

  if (url.pathname === "/api/editor/analytics" && request.method === "GET") {
    const email = await verifyEditorToken(parseCookies(request)[EDITOR_COOKIE], env);
    if (!email) {
      return jsonResponse({ ok: false, error: "Sessão expirada." }, { status: 401 });
    }

    return jsonResponse({ ok: true, analytics: await readAnalytics(env) });
  }

  if (url.pathname === "/api/editor/login" && request.method === "POST") {
    if (!await loginAllowed(request, env)) return jsonResponse({ ok: false, error: "Muitas tentativas. Aguarde 15 minutos." }, { status: 429, headers: { "retry-after": "900" } });
    const body = await readBody(request, 4096).catch(() => null);
    if (!isEditableConfig(body)) return jsonResponse({ ok: false, error: "Dados de acesso inválidos." }, { status: 400 });
    const email = normalizeEmail(body.email);

    if (!env.EDITOR_PASSWORD || !editorAllowedEmails(env).has(email) || String(body.password ?? "") !== env.EDITOR_PASSWORD) {
      return jsonResponse({ ok: false, error: "E-mail ou senha inválidos." }, { status: 401 });
    }

    const token = await createEditorToken(email, env);
    return jsonResponse(
      { ok: true, email },
      {
        headers: {
          "set-cookie": `${EDITOR_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=64800`,
        },
      },
    );
  }

  if (url.pathname === "/api/editor/logout" && request.method === "POST") {
    return jsonResponse(
      { ok: true },
      {
        headers: {
          "set-cookie": `${EDITOR_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
        },
      },
    );
  }

  if (url.pathname === "/api/editor/session" && request.method === "GET") {
    const email = await verifyEditorToken(parseCookies(request)[EDITOR_COOKIE], env);
    return jsonResponse({ ok: true, authenticated: Boolean(email), email });
  }

  if (url.pathname === "/api/editor/config" && request.method === "PUT") {
    const email = await verifyEditorToken(parseCookies(request)[EDITOR_COOKIE], env);
    if (!email) {
      return jsonResponse({ ok: false, error: "Sessão expirada." }, { status: 401 });
    }

    let body: unknown;
    try { body = await readBody(request, MAX_CONFIG_SIZE); }
    catch { return jsonResponse({ ok: false, error: "Conteúdo inválido ou grande demais." }, { status: 413 }); }
    if (!isEditableConfig(body) || !isEditableConfig(body.config)) {
      return jsonResponse({ ok: false, error: "Configuração inválida." }, { status: 400 });
    }

    return saveEditorConfig(env, mergeEditorConfig(body.config));
  }

  return jsonResponse({ ok: false, error: "Rota não encontrada." }, { status: 404 });
}

async function handleAnalyticsApi(request: Request, env: Env) {
  const url = new URL(request.url);

  if (url.pathname === "/api/analytics/view" && request.method === "POST") {
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) return jsonResponse({ ok: false }, { status: 403 });
    await incrementAnalytics(env, "pageViews");
    return jsonResponse({ ok: true });
  }

  return jsonResponse({ ok: false, error: "Rota não encontrada." }, { status: 404 });
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      url.protocol = "https:";
      return Response.redirect(url.href, 308);
    }

    if (url.pathname.startsWith("/api/editor/")) {
      return handleEditorApi(request, env).catch(() => jsonResponse({ ok: false, error: "O editor está temporariamente indisponível. Tente novamente." }, { status: 503 }));
    }

    if (url.pathname.startsWith("/api/analytics/")) {
      return handleAnalyticsApi(request, env).catch(() => jsonResponse({ ok: false }, { status: 503 }));
    }

    // This site uses explicit API routes, not React Server Actions.
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
    }

    if (url.pathname === "/checkout") {
      if (request.method === "GET") ctx.waitUntil(incrementAnalytics(env, "checkoutClicks").catch(() => undefined));
      const config = await readEditorConfig(env).catch(() => ({}));
      return Response.redirect(getTicketUrl(config), 302);
    }

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    return handler.fetch(request, env, ctx);
  },
};

export default worker;

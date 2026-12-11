import type { SiteEditorConfig } from "./editor-config";

const CONFIG_URL = "/api/editor/config";

function ordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordered);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, ordered(item)]));
  }
  return value;
}

export function sameConfig(a: unknown, b: unknown): boolean {
  return JSON.stringify(ordered(a)) === JSON.stringify(ordered(b));
}

async function requestConfig(init: RequestInit, fetcher: typeof fetch) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (init.signal?.aborted) abort();
  init.signal?.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 25_000);
  try {
    const response = await fetcher(CONFIG_URL, { ...init, cache: "no-store", signal: controller.signal });
    if (response.status === 401) throw new Error("Sua sessão expirou. Mantenha esta página aberta e entre novamente no editor em outra aba para publicar.");
    if (response.status === 413) throw new Error("As fotos ultrapassaram o limite de publicação. Reduza o tamanho de algumas imagens e tente novamente.");
    if (!response.ok) throw new Error("Não foi possível confirmar a publicação. Suas alterações continuam no editor; tente novamente.");
    const data: unknown = await response.json();
    if (!data || typeof data !== "object" || !("ok" in data) || data.ok !== true || !("config" in data) || !data.config || typeof data.config !== "object" || Array.isArray(data.config)) {
      throw new Error("O servidor não confirmou o conteúdo publicado. Suas alterações continuam no editor.");
    }
    return data.config;
  } finally {
    clearTimeout(timeout);
    init.signal?.removeEventListener("abort", abort);
  }
}

export function readPublishedConfig(signal?: AbortSignal, fetcher: typeof fetch = fetch) {
  return requestConfig({ credentials: "omit", signal }, fetcher);
}

export async function publishConfig(config: SiteEditorConfig, fetcher: typeof fetch = fetch) {
  const body = JSON.stringify({ config });
  if (new TextEncoder().encode(body).byteLength > 2_000_000) {
    throw new Error("As fotos ultrapassaram o limite de publicação. Reduza o tamanho de algumas imagens e tente novamente.");
  }
  const saved = await requestConfig({
    method: "PUT",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body,
  }, fetcher);
  if (!sameConfig(saved, config)) {
    throw new Error("O servidor não preservou todas as alterações. Mantenha o editor aberto e tente publicar novamente.");
  }
  // Confirm through the same anonymous endpoint used by every visitor.
  const published = await readPublishedConfig(undefined, fetcher);
  if (!sameConfig(published, config)) {
    throw new Error("O conteúdo público mudou durante a publicação. Mantenha o editor aberto e confira o site antes de tentar novamente.");
  }
}

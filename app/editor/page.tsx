"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { defaultEditorConfig, mergeEditorConfig, type SectionKey, type SiteEditorConfig } from "../editor-config";
import { SiteHome } from "../page";
import { publishConfig, readPublishedConfig } from "../editor-publication";

type SaveState = "idle" | "saving" | "saved" | "error";

type AnalyticsCounts = {
  pageViews: number;
  checkoutClicks: number;
  updatedAt: number | null;
};

const LOCAL_EMAIL_KEY = "transbordo-editor-email-v2";

function rememberEmail(email: string) {
  try {
    window.localStorage.setItem(LOCAL_EMAIL_KEY, email);
  } catch {
    // Editing still works when the browser blocks local storage.
  }
}

const sectionLabels: Array<{ key: SectionKey; label: string }> = [
  { key: "community", label: "Comunidade" },
  { key: "film", label: "Movimento" },
  { key: "memory", label: "Registros" },
  { key: "proof", label: "Construído por mulheres" },
  { key: "essence", label: "Essência" },
  { key: "moments", label: "Momentos" },
  { key: "inside", label: "INSIDE" },
  { key: "insideGallery", label: "Fotos INSIDE" },
  { key: "stage", label: "Palestrantes" },
  { key: "lidiane", label: "Lidiane Santos" },
  { key: "supporters", label: "Marcas" },
  { key: "impact", label: "Experiência" },
  { key: "experience", label: "O que vai viver" },
  { key: "event", label: "Evento" },
  { key: "final", label: "Chamada final" },
];

function Field({
  label,
  value,
  onChange,
  type = "text",
  name,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "url" | "color" | "password" | "email";
  name?: string;
  autoComplete?: string;
}) {
  return (
    <label className="editor-field">
      <span>{label}</span>
      <input
        type={type}
        name={name}
        autoComplete={autoComplete}
        spellCheck={type === "email" ? false : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function PanelText({
  children,
  tone = "normal",
}: {
  children: string;
  tone?: "normal" | "success" | "error";
}) {
  return <p className={`editor-helper editor-helper-${tone}`}>{children}</p>;
}

export default function EditorPage() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginPending, setLoginPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const revision = useRef(0);
  const publishing = useRef(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [toolbarHeight, setToolbarHeight] = useState(76);
  const [config, setConfig] = useState<SiteEditorConfig>(defaultEditorConfig);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const [analytics, setAnalytics] = useState<AnalyticsCounts>({ pageViews: 0, checkoutClicks: 0, updatedAt: null });
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState("");

  const editorStyle = useMemo(
    () =>
      ({
        "--editor-pink": config.theme.primaryPink,
        "--editor-pink-deep": config.theme.deepPink,
        "--editor-gold": config.theme.gold,
        "--editor-bg": config.theme.background,
        "--editor-ink": config.theme.ink,
        "--editor-toolbar-height": `${toolbarHeight}px`,
      }) as CSSProperties,
    [config.theme, toolbarHeight],
  );

  const loadConfig = async () => {
    setConfig(mergeEditorConfig(await readPublishedConfig()));
  };

  const loadAnalytics = async () => {
    setAnalyticsLoading(true);
    setAnalyticsError("");
    try {
      const response = await fetch("/api/editor/analytics", { cache: "no-store", credentials: "include" });
      if (!response.ok) {
        throw new Error("Não foi possível carregar as estatísticas.");
      }

      const data = (await response.json()) as { analytics?: Partial<AnalyticsCounts> };
      setAnalytics({
        pageViews: Number(data.analytics?.pageViews ?? 0),
        checkoutClicks: Number(data.analytics?.checkoutClicks ?? 0),
        updatedAt: typeof data.analytics?.updatedAt === "number" ? data.analytics.updatedAt : null,
      });
    } catch {
      setAnalyticsError("Não foi possível atualizar as estatísticas. Tente novamente.");
    } finally {
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        setEmail(window.localStorage.getItem(LOCAL_EMAIL_KEY) ?? "");
      } catch {
        // The initial empty email is valid when storage is unavailable.
      }
    });
    fetch("/api/editor/session", { cache: "no-store", credentials: "include" })
      .then((response) => {
        if (!response.ok) throw new Error("Session unavailable");
        return response.json() as Promise<{ authenticated?: boolean; email?: string }>;
      })
      .then((data: { authenticated?: boolean; email?: string }) => {
        setAuthenticated(Boolean(data.authenticated));
        if (data.authenticated) {
          if (data.email) {
            rememberEmail(data.email);
          }
          return Promise.all([loadConfig(), loadAnalytics()]);
        }
        return undefined;
      })
      .catch(() => {
        setAuthenticated(false);
        setLoginError("Não foi possível conectar ao editor. Verifique sua conexão e tente novamente.");
      })
      .finally(() => setCheckingSession(false));
  }, []);

  const updateConfig = (next: SiteEditorConfig) => {
    revision.current += 1;
    setConfig(next);
    setDirty(true);
    if (!publishing.current) setSaveState("idle");
    setSaveError("");
  };

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    const measure = () => setToolbarHeight(Math.ceil(toolbar.getBoundingClientRect().height));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, [authenticated, checkingSession]);

  useEffect(() => {
    if (!panelOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setPanelOpen(false);
      if (event.key !== "Tab") return;
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), a[href]");
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      previousFocus?.focus();
    };
  }, [panelOpen]);

  const updateGroup = <K extends keyof SiteEditorConfig>(key: K, value: Partial<SiteEditorConfig[K]>) => {
    updateConfig({
      ...config,
      [key]: {
        ...(config[key] as Record<string, unknown>),
        ...(value as Record<string, unknown>),
      },
    });
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError("");
    setLoginPending(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const response = await fetch("/api/editor/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
      const data = (await response.json()) as { email?: string; error?: string };
      if (!response.ok) {
        setLoginError(data.error ?? "Não foi possível entrar. Tente novamente.");
        return;
      }
      await Promise.all([loadConfig(), loadAnalytics()]);
      rememberEmail(data.email ?? normalizedEmail);
      setEmail(data.email ?? normalizedEmail);
      setAuthenticated(true);
      setPassword("");
    } catch {
      setLoginError("Não foi possível entrar. Verifique sua conexão e tente novamente.");
    } finally {
      setLoginPending(false);
    }
  };

  const saveConfig = async () => {
    if (publishing.current) return;
    publishing.current = true;
    setSaveState("saving");
    setSaveError("");
    const savedRevision = revision.current;

    try {
      await publishConfig(config);
      if (savedRevision === revision.current) {
        setDirty(false);
        setSaveState("saved");
      } else {
        setSaveState("idle");
      }
    } catch (error) {
      setSaveState("error");
      setSaveError(error instanceof Error && error.name === "Error" ? error.message : "Não foi possível confirmar a publicação. Suas alterações continuam no editor; tente novamente.");
    } finally {
      publishing.current = false;
    }
  };

  const logout = async () => {
    if (dirty && !window.confirm("Sair sem salvar as alterações?")) return;
    try {
      const response = await fetch("/api/editor/logout", { method: "POST", credentials: "include" });
      if (!response.ok) throw new Error("Logout failed");
      setAuthenticated(false);
      setDirty(false);
      setPanelOpen(false);
      setPassword("");
    } catch {
      setSaveState("error");
    }
  };

  const checkoutRate = analytics.pageViews > 0 ? Math.round((analytics.checkoutClicks / analytics.pageViews) * 1000) / 10 : 0;
  const analyticsUpdatedAt = analytics.updatedAt
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(analytics.updatedAt))
    : "Ainda sem dados";

  if (checkingSession) {
    return (
      <main className="editor-shell editor-shell-login">
        <div className="editor-login-card">
          <p>Carregando editor...</p>
        </div>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main className="editor-shell editor-shell-login">
        <form className="editor-login-card" onSubmit={handleLogin}>
          <span className="editor-kicker">Área privada</span>
          <h1>Editor do site</h1>
          <p>Entre para editar o site clicando nos textos e fotos da própria página.</p>
          <Field label="E-mail" type="email" name="email" autoComplete="off" value={email} onChange={setEmail} />
          <Field label="Senha" type="password" name="password" autoComplete="current-password" value={password} onChange={setPassword} />
          {loginError ? <strong className="editor-error" role="alert">{loginError}</strong> : null}
          <button className="editor-button editor-button-primary" type="submit" disabled={loginPending}>
            {loginPending ? "Entrando..." : "Entrar e editar"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <div className="site-inline-editor" style={editorStyle}>
      <SiteHome
        editorMode
        editorConfig={config}
        onEditorConfigChange={updateConfig}
        editorToolbar={
          <>
            <div className="inline-editor-toolbar" ref={toolbarRef} role="region" aria-label="Barra do editor">
              <div>
                <span>Modo edição</span>
                <strong>Clique em textos e fotos para mudar.</strong>
              </div>
              <div className="inline-editor-actions">
                <span role="status" aria-live="polite">
                  {saveState === "saved" ? <em className="inline-editor-saved">Publicado para todos</em> : null}
                  {dirty && saveState === "idle" ? <em>Alterações não publicadas</em> : null}
                </span>
                {saveState === "error" ? <em className="inline-editor-error" role="alert">{saveError || "Não foi possível concluir. Tente novamente."}</em> : null}
                <button type="button" onClick={() => setPanelOpen(true)}>
                  Ajustes
                </button>
                <a href="/" target="_blank" rel="noopener noreferrer">
                  Ver site
                </a>
                <button type="button" onClick={logout}>
                  Sair
                </button>
                <button type="button" className="is-primary" onClick={saveConfig} disabled={saveState === "saving"}>
                  {saveState === "saving" ? "Publicando..." : "Salvar e publicar"}
                </button>
              </div>
            </div>
            <div className="inline-editor-help" aria-label="Como editar">
              <span>1. Clique no texto</span>
              <span>2. Toque na foto</span>
              <span>3. Salvar e publicar</span>
            </div>
          </>
        }
      />

      {panelOpen ? (
        <div className="editor-side-overlay" role="dialog" aria-modal="true" aria-label="Ajustes do site">
          <div className="editor-side-panel" ref={panelRef}>
            <header>
              <div>
                <span className="editor-kicker">Ajustes gerais</span>
                <h2>Cores, links, seções e métricas</h2>
              </div>
              <button type="button" onClick={() => setPanelOpen(false)} aria-label="Fechar ajustes">
                Fechar
              </button>
            </header>

            <PanelText>O conteúdo principal você muda clicando diretamente na página. Esta lateral serve para ajustes globais.</PanelText>

            <section className="editor-panel">
              <div className="editor-panel-heading">
                <span>Cores</span>
                <h3>Identidade visual</h3>
              </div>
              <div className="editor-grid editor-grid-colors">
                <Field label="Pink principal" type="color" value={config.theme.primaryPink} onChange={(value) => updateGroup("theme", { primaryPink: value })} />
                <Field label="Pink profundo" type="color" value={config.theme.deepPink} onChange={(value) => updateGroup("theme", { deepPink: value })} />
                <Field label="Detalhe" type="color" value={config.theme.gold} onChange={(value) => updateGroup("theme", { gold: value })} />
                <Field label="Fundo" type="color" value={config.theme.background} onChange={(value) => updateGroup("theme", { background: value })} />
                <Field label="Texto" type="color" value={config.theme.ink} onChange={(value) => updateGroup("theme", { ink: value })} />
              </div>
            </section>

            <section className="editor-panel">
              <div className="editor-panel-heading">
                <span>Evento</span>
                <h3>Links e dados</h3>
              </div>
              <div className="editor-grid">
                <Field label="Titulo do evento" value={config.event.title} onChange={(value) => updateGroup("event", { title: value })} />
                <Field label="Data" value={config.event.date} onChange={(value) => updateGroup("event", { date: value })} />
                <Field label="Horario" value={config.event.time} onChange={(value) => updateGroup("event", { time: value })} />
                <Field label="Local" value={config.event.location} onChange={(value) => updateGroup("event", { location: value })} />
                <Field label="Preco" value={config.event.price} onChange={(value) => updateGroup("event", { price: value })} />
                <Field label="Link de inscrição" type="url" value={config.event.ticketUrl} onChange={(value) => updateGroup("event", { ticketUrl: value })} />
                <Field label="WhatsApp" type="url" value={config.event.whatsappUrl} onChange={(value) => updateGroup("event", { whatsappUrl: value })} />
                <Field label="Grupo da comunidade" type="url" value={config.event.groupUrl} onChange={(value) => updateGroup("event", { groupUrl: value })} />
              </div>
            </section>

            <section className="editor-panel">
              <div className="editor-panel-heading">
                <span>Seções</span>
                <h3>Mostrar ou ocultar</h3>
              </div>
              <div className="editor-section-switches">
                {sectionLabels.map((item) => (
                  <label className="editor-switch" key={item.key}>
                    <input
                      type="checkbox"
                      checked={config.sections[item.key]}
                      onChange={(event) =>
                        updateGroup("sections", {
                          [item.key]: event.target.checked,
                        } as Partial<SiteEditorConfig["sections"]>)
                      }
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </section>

            <section className="editor-panel editor-analytics-panel">
              <div className="editor-panel-heading">
                <span>Métricas</span>
                <h3>Acessos e checkout</h3>
                {analyticsError ? <p role="alert">{analyticsError}</p> : null}
              </div>
              <div className="editor-metric-grid">
                <article className="editor-metric-card">
                  <span>Acessos ao site</span>
                  <strong>{analytics.pageViews.toLocaleString("pt-BR")}</strong>
                </article>
                <article className="editor-metric-card">
                  <span>Cliques para checkout</span>
                  <strong>{analytics.checkoutClicks.toLocaleString("pt-BR")}</strong>
                </article>
                <article className="editor-metric-card">
                  <span>Cliques por acesso</span>
                  <strong>{checkoutRate.toLocaleString("pt-BR")}%</strong>
                </article>
              </div>
              <div className="editor-analytics-footer">
                <small>Última atualização: {analyticsUpdatedAt}</small>
                <button className="editor-button" type="button" onClick={loadAnalytics} disabled={analyticsLoading}>
                  {analyticsLoading ? "Atualizando..." : "Atualizar métricas"}
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}

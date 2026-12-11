declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    EDITOR_SESSION_SECRET?: string;
    EDITOR_PASSWORD?: string;
  }
}

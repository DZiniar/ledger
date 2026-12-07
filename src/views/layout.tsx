import type { Child } from "hono/jsx";
import type { User } from "../types.js";

export interface LayoutProps {
  title: string;
  user: User | null;
  active?: "workspace" | "documents" | "home";
  children: Child;
}

export function Layout({ title, user, active, children }: LayoutProps) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <title>{title}</title>
        <link rel="stylesheet" href="/app.css" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </head>
      <body>
        <a class="skip-link" href="#main">Skip to content</a>
        <header class="site-header">
          <div class="shell header-row">
            <a class="wordmark" href="/">
              <span class="wordmark-mark" aria-hidden="true"></span>
              Ledger
            </a>
            <nav class="site-nav" aria-label="Main">
              {user && (
                <a class={active === "workspace" ? "nav-link is-active" : "nav-link"} href="/app">
                  Workspace
                </a>
              )}
              {user && (
                <a class={active === "documents" ? "nav-link is-active" : "nav-link"} href="/documents">
                  Documents
                </a>
              )}
            </nav>
            <div class="header-user">
              {user ? (
                <>
                  <span class="user-name" title={user.name}>{user.name}</span>
                  <form method="post" action="/logout">
                    <button class="button button-quiet" type="submit">Sign out</button>
                  </form>
                </>
              ) : (
                <a class="button button-quiet" href="/login">Sign in</a>
              )}
            </div>
          </div>
        </header>
        <main id="main" class="shell">
          {children}
        </main>
        <footer class="site-footer shell">
          <span>Ledger is a local demo. Answers come from bundled documents and three read-only SQLite datasets.</span>
          <span class="footer-meta">Server-rendered · no client framework</span>
        </footer>
      </body>
    </html>
  );
}

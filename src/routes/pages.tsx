import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Db } from "../db.js";
import type { Config } from "../config.js";
import {
  SESSION_COOKIE,
  signSession,
  verifySession,
} from "../auth.js";
import { createGuestUser, getUser } from "../stores/users.js";
import type { User } from "../types.js";
import { DocumentPage, DocumentsPage, Landing, LoginPage, Workspace } from "../views/pages.js";
import { getThread, listMessages, listThreads } from "../stores/threads.js";
import { getDocumentBySlug, listDocuments } from "../stores/documents.js";

export interface AppEnv {
  Variables: {
    user: User | null;
  };
}

export function attachUser(app: Hono<AppEnv>, db: Db, config: Config): void {
  app.use("*", async (c, next) => {
    const raw = getCookie(c, SESSION_COOKIE);
    const userId = verifySession(config.sessionSecret, raw);
    c.set("user", userId ? getUser(db, userId) : null);
    await next();
  });
}

export function registerPages(
  app: Hono<AppEnv>,
  db: Db,
  config: Config,
): void {
  app.get("/", (c) => {
    const user = c.get("user");
    return c.html(<Landing user={user} />);
  });

  app.get("/login", (c) => {
    if (c.get("user")) return c.redirect("/app");
    return c.html(<LoginPage />);
  });

  app.post("/login", async (c) => {
    const form = await c.req.formData();
    const name = String(form.get("name") ?? "").trim();
    const user = createGuestUser(db, name);
    const maxAge = 30 * 24 * 60 * 60;

    setCookie(c, SESSION_COOKIE, signSession(config.sessionSecret, user.id), {
      httpOnly: true,
      sameSite: "Lax",
      path: "/",
      maxAge,
      secure: config.isProduction,
    });

    return c.redirect("/app");
  });

  app.post("/logout", (c) => {
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.redirect("/");
  });

  app.get("/app", (c) => {
    const user = c.get("user");
    if (!user) return c.redirect("/login");
    const threads = listThreads(db, user.id);
    return c.html(
      <Workspace user={user} threads={threads} activeThread={null} messages={[]} />,
    );
  });

  app.get("/app/:threadId", (c) => {
    const user = c.get("user");
    if (!user) return c.redirect("/login");

    const thread = getThread(db, user.id, c.req.param("threadId"));
    if (!thread) return c.redirect("/app");

    return c.html(
      <Workspace
        user={user}
        threads={listThreads(db, user.id)}
        activeThread={thread}
        messages={listMessages(db, thread.id)}
      />,
    );
  });

  app.get("/documents", (c) => {
    const user = c.get("user");
    if (!user) return c.redirect("/login");
    return c.html(<DocumentsPage user={user} documents={listDocuments(db)} />);
  });

  app.get("/documents/:slug", (c) => {
    const user = c.get("user");
    if (!user) return c.redirect("/login");

    const document = getDocumentBySlug(db, c.req.param("slug"));
    if (!document) return c.notFound();

    return c.html(<DocumentPage user={user} document={document} />);
  });
}

import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { logger } from "hono/logger";
import type { Config } from "./config.js";
import type { Db } from "./db.js";
import { attachUser, registerPages, type AppEnv } from "./routes/pages.js";
import { registerChat } from "./routes/chat.js";

export function createApp(config: Config, db: Db): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  if (!config.isProduction) {
    app.use("*", logger());
  }

  app.use("/app.css", serveStatic({ root: "./public" }));
  app.use("/chat.js", serveStatic({ root: "./public" }));
  app.use("/favicon.svg", serveStatic({ root: "./public" }));

  attachUser(app, db, config);
  registerChat(app, db, config.demoDbDir);
  registerPages(app, db, config);

  app.notFound((c) =>
    c.html(
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <title>Not found — Ledger</title>
          <link rel="stylesheet" href="/app.css" />
        </head>
        <body>
          <main class="shell not-found">
            <p class="eyebrow">404</p>
            <h1>That page is not here.</h1>
            <p class="lead">The address may be old, or the conversation may belong to another session.</p>
            <a class="button button-primary" href="/">Back to the start</a>
          </main>
        </body>
      </html>,
      404,
    ),
  );

  return app;
}

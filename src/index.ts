import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { openDatabase } from "./db.js";

const config = loadConfig();
const db = openDatabase(config.databasePath);
const app = createApp(config, db);

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.log(`Ledger listening on http://localhost:${info.port}`);
});

function shutdown(): void {
  db.close();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

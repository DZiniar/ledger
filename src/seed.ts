import Database from "better-sqlite3";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./config.js";
import { openDatabase } from "./db.js";

const contentDir = fileURLToPath(new URL("../content", import.meta.url));

function lcg(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function pick<T>(random: () => number, values: readonly T[]): T {
  const value = values[Math.floor(random() * values.length)];
  if (value === undefined) throw new Error("empty pool");
  return value;
}

function isoDay(offset: number): string {
  const date = new Date("2025-08-01T12:00:00.000Z");
  date.setUTCDate(date.getUTCDate() - offset);
  return date.toISOString();
}

function seedDocuments(): void {
  const config = loadConfig();
  const db = openDatabase(config.databasePath);
  const files = readdirSync(contentDir).filter((file) => file.endsWith(".md"));

  const upsert = db.prepare(`
    INSERT INTO documents (id, slug, title, body, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET title = excluded.title, body = excluded.body, updated_at = excluded.updated_at
  `);

  for (const file of files) {
    const raw = readFileSync(join(contentDir, file), "utf8");
    const titleMatch = raw.match(/^#\s+(.+)$/m);
    const title = titleMatch?.[1]?.trim() ?? file.replace(/\.md$/, "");
    const body = raw.replace(/^#\s+.+\n?/, "").trim();
    const slug = file.replace(/\.md$/, "");
    upsert.run(`doc_${slug}`, slug, title, body, new Date().toISOString());
  }

  console.log(`seeded ${files.length} documents into ${config.databasePath}`);
  db.close();
}

function resetDatabase(path: string, schema: string): Database.Database {
  mkdirSync(join(path, ".."), { recursive: true });
  const db = new Database(path);
  db.exec(schema);
  return db;
}

function seedCommerce(dir: string): void {
  const random = lcg(41);
  const db = resetDatabase(
    join(dir, "commerce.db"),
    `DROP TABLE IF EXISTS orders;
     CREATE TABLE orders (
       id INTEGER PRIMARY KEY,
       customer TEXT NOT NULL,
       region TEXT NOT NULL,
       channel TEXT NOT NULL,
       amount_cents INTEGER NOT NULL,
       created_at TEXT NOT NULL
     );`,
  );

  const insert = db.prepare(
    "INSERT INTO orders (customer, region, channel, amount_cents, created_at) VALUES (?, ?, ?, ?, ?)",
  );
  const regions = ["EMEA", "APAC", "Americas"] as const;
  const channels = ["Direct", "Paid search", "Partner", "Referral"] as const;

  for (let index = 1; index <= 64; index += 1) {
    const region = pick(random, regions);
    const channel = pick(random, channels);
    const base = channel === "Paid search" ? 18000 : channel === "Partner" ? 24000 : 9500;
    const amount = base + Math.floor(random() * 26000);
    insert.run(
      `customer-${(index % 17) + 1}`,
      region,
      channel,
      amount,
      isoDay(Math.floor(random() * 90)),
    );
  }

  db.close();
}

function seedSupport(dir: string): void {
  const random = lcg(77);
  const db = resetDatabase(
    join(dir, "support.db"),
    `DROP TABLE IF EXISTS tickets;
     CREATE TABLE tickets (
       id INTEGER PRIMARY KEY,
       subject TEXT NOT NULL,
       team TEXT NOT NULL,
       priority TEXT NOT NULL,
       status TEXT NOT NULL,
       first_response_minutes INTEGER NOT NULL,
       created_at TEXT NOT NULL
     );`,
  );

  const insert = db.prepare(
    "INSERT INTO tickets (subject, team, priority, status, first_response_minutes, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  const teams = ["Billing", "Platform", "Onboarding", "Infrastructure"] as const;
  const targets: Record<(typeof teams)[number], number> = {
    Billing: 30,
    Platform: 120,
    Onboarding: 240,
    Infrastructure: 480,
  };
  const priorities = ["low", "normal", "high"] as const;

  for (let index = 1; index <= 48; index += 1) {
    const team = pick(random, teams);
    const base = targets[team];
    insert.run(
      `ticket ${index}`,
      team,
      pick(random, priorities),
      random() > 0.35 ? "closed" : "open",
      Math.max(4, Math.round(base * (0.35 + random() * 1.8))),
      isoDay(Math.floor(random() * 90)),
    );
  }

  db.close();
}

function seedRecruiting(dir: string): void {
  const random = lcg(113);
  const db = resetDatabase(
    join(dir, "recruiting.db"),
    `DROP TABLE IF EXISTS candidates;
     CREATE TABLE candidates (
       id INTEGER PRIMARY KEY,
       name TEXT NOT NULL,
       role TEXT NOT NULL,
       stage TEXT NOT NULL,
       source TEXT NOT NULL,
       applied_at TEXT NOT NULL
     );`,
  );

  const insert = db.prepare(
    "INSERT INTO candidates (name, role, stage, source, applied_at) VALUES (?, ?, ?, ?, ?)",
  );
  const stages = ["Applied", "Screen", "Interview", "Offer", "Hired"] as const;
  const sources = ["Inbound", "Referral", "Sourced", "Event"] as const;
  const roles = ["Engineer", "Designer", "Analyst"] as const;

  for (let index = 1; index <= 40; index += 1) {
    insert.run(
      `candidate ${index}`,
      pick(random, roles),
      pick(random, stages),
      pick(random, sources),
      isoDay(Math.floor(random() * 120)),
    );
  }

  db.close();
}

const demoDir = loadConfig().demoDbDir;
mkdirSync(demoDir, { recursive: true });
seedDocuments();
seedCommerce(demoDir);
seedSupport(demoDir);
seedRecruiting(demoDir);
console.log(`seeded demo databases into ${demoDir}`);

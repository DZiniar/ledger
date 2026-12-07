import Database from "better-sqlite3";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { openDatabase } from "../src/db.js";
import { chunkText, runAgent } from "../src/agent/agent.js";
import { encodeEvent, parseEvents } from "../src/agent/events.js";
import { appendMessage, createThread, listMessages, listThreads } from "../src/stores/threads.js";
import { createGuestUser } from "../src/stores/users.js";
import type { AgentEvent } from "../src/agent/events.js";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function seededDemoDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "ledger-agent-"));
  tempDirs.push(dir);
  const db = new Database(join(dir, "commerce.db"));
  db.exec(`
    CREATE TABLE orders (
      region TEXT NOT NULL,
      channel TEXT NOT NULL,
      amount_cents INTEGER NOT NULL
    );
  `);
  db.prepare("INSERT INTO orders VALUES (?, ?, ?)").run("EMEA", "Direct", 120000);
  db.prepare("INSERT INTO orders VALUES (?, ?, ?)").run("EMEA", "Paid search", 30000);
  db.prepare("INSERT INTO orders VALUES (?, ?, ?)").run("APAC", "Direct", 50000);
  db.close();
  return dir;
}

async function collect(events: AsyncIterable<AgentEvent>): Promise<AgentEvent[]> {
  const collected: AgentEvent[] = [];
  for await (const event of events) collected.push(event);
  return collected;
}

describe("runAgent", () => {
  it("streams statuses, text and a chart for a data question", async () => {
    const db = openDatabase(":memory:");
    const events = await collect(runAgent("Revenue by region", {
      db,
      demoDbDir: seededDemoDir(),
      delayMs: 0,
    }));

    const text = events
      .filter((event) => event.type === "text")
      .map((event) => (event as { text: string }).text)
      .join("");
    const chart = events.find((event) => event.type === "chart");

    expect(events[0]).toEqual({ type: "status", status: "thinking" });
    expect(text).toContain("EMEA: $1,500");
    expect(text).toContain("APAC: $500");
    expect(chart).toBeDefined();
    expect((chart as { chart: { points: unknown[] } }).chart.points).toHaveLength(2);
    db.close();
  });

  it("searches bundled documents by keyword", async () => {
    const db = openDatabase(":memory:");
    db.prepare(
      "INSERT INTO documents (id, slug, title, body, updated_at) VALUES (?, ?, ?, ?, ?)",
    ).run("doc_1", "security", "Security notes", "Secrets live in the environment. Never commit .env files.", new Date().toISOString());

    const events = await collect(runAgent(
      "What does the security document say about secrets?",
      { db, demoDbDir: seededDemoDir(), delayMs: 0 },
    ));
    const text = events
      .filter((event) => event.type === "text")
      .map((event) => (event as { text: string }).text)
      .join("");

    expect(text).toContain("Security notes");
    expect(text).toContain("Secrets live in the environment");
    db.close();
  });

  it("reports a missing demo database without crashing", async () => {
    const db = openDatabase(":memory:");
    const events = await collect(runAgent("Revenue by region", {
      db,
      demoDbDir: join(tmpdir(), "ledger-does-not-exist"),
      delayMs: 0,
    }));

    expect(events.some((event) => event.type === "error")).toBe(true);
    db.close();
  });

  it("answers a greeting and a help request", async () => {
    const db = openDatabase(":memory:");
    const greeting = await collect(runAgent("hello", { db, demoDbDir: "", delayMs: 0 }));
    const help = await collect(runAgent("help", { db, demoDbDir: "", delayMs: 0 }));

    expect(greeting.some((event) => event.type === "text")).toBe(true);
    expect(help.some((event) => event.type === "text")).toBe(true);
    db.close();
  });
});

describe("chunkText", () => {
  it("keeps the full text and respects the size", () => {
    const text = "One two three four five six seven eight nine ten.";
    const chunks = chunkText(text, 12);
    expect(chunks.join("")).toBe(text);
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(12);
  });

  it("returns the text unchanged when it fits", () => {
    expect(chunkText("short", 40)).toEqual(["short"]);
  });
});

describe("events", () => {
  it("encodes one JSON object per line and parses partial buffers", () => {
    const encoded = encodeEvent({ type: "status", status: "thinking" }) +
      encodeEvent({ type: "text", text: "hello" }) + '{"type":"dog';

    const { events, rest } = parseEvents(encoded);

    expect(events).toHaveLength(2);
    expect(events[0]).toEqual({ type: "status", status: "thinking" });
    expect(rest).toBe('{"type":"dog');
  });

  it("drops malformed lines", () => {
    const { events } = parseEvents("not json\n\n{\"type\":\"status\",\"status\":\"writing\"}\n");
    expect(events).toHaveLength(1);
  });
});

describe("thread store", () => {
  it("scopes threads to the user and keeps message order", () => {
    const db = openDatabase(":memory:");
    const ada = createGuestUser(db, "Ada");
    const grace = createGuestUser(db, "Grace");

    const thread = createThread(db, ada.id, "Revenue by region");
    appendMessage(db, thread.id, "user", "Revenue by region");
    appendMessage(db, thread.id, "assistant", "EMEA leads.");

    expect(listThreads(db, ada.id)).toHaveLength(1);
    expect(listThreads(db, grace.id)).toHaveLength(0);
    expect(listMessages(db, thread.id).map((message) => message.role)).toEqual([
      "user",
      "assistant",
    ]);
    db.close();
  });
});

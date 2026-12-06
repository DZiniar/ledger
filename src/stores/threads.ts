import type { Db } from "../db.js";
import { newId } from "../auth.js";
import type { ChartSpec, Message, Thread } from "../types.js";

interface ThreadRow {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

interface MessageRow {
  id: string;
  thread_id: string;
  role: "user" | "assistant";
  body: string;
  chart_json: string | null;
  created_at: string;
}

function toThread(row: ThreadRow): Thread {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toMessage(row: MessageRow): Message {
  let chart: ChartSpec | null = null;
  if (row.chart_json) {
    try {
      chart = JSON.parse(row.chart_json) as ChartSpec;
    } catch {
      chart = null;
    }
  }

  return {
    id: row.id,
    threadId: row.thread_id,
    role: row.role,
    body: row.body,
    chart,
    createdAt: row.created_at,
  };
}

export function titleFromMessage(message: string): string {
  const clean = message.replace(/\s+/g, " ").trim();
  if (clean.length <= 52) return clean || "New conversation";
  return `${clean.slice(0, 51).trimEnd()}…`;
}

export function createThread(db: Db, userId: string, title: string): Thread {
  const now = new Date().toISOString();
  const thread: Thread = {
    id: newId("thr"),
    userId,
    title: title.slice(0, 80),
    createdAt: now,
    updatedAt: now,
  };

  db.prepare(
    "INSERT INTO threads (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
  ).run(thread.id, thread.userId, thread.title, thread.createdAt, thread.updatedAt);

  return thread;
}

export function listThreads(db: Db, userId: string, limit = 30): Thread[] {
  const rows = db
    .prepare(
      "SELECT id, user_id, title, created_at, updated_at FROM threads WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?",
    )
    .all(userId, limit) as ThreadRow[];
  return rows.map(toThread);
}

export function getThread(db: Db, userId: string, id: string): Thread | null {
  const row = db
    .prepare(
      "SELECT id, user_id, title, created_at, updated_at FROM threads WHERE id = ? AND user_id = ?",
    )
    .get(id, userId) as ThreadRow | undefined;
  return row ? toThread(row) : null;
}

export function listMessages(db: Db, threadId: string): Message[] {
  const rows = db
    .prepare(
      "SELECT id, thread_id, role, body, chart_json, created_at FROM messages WHERE thread_id = ? ORDER BY created_at ASC, rowid ASC",
    )
    .all(threadId) as MessageRow[];
  return rows.map(toMessage);
}

export function appendMessage(
  db: Db,
  threadId: string,
  role: "user" | "assistant",
  body: string,
  chart: ChartSpec | null = null,
): Message {
  const now = new Date().toISOString();
  const message: Message = {
    id: newId("msg"),
    threadId,
    role,
    body,
    chart,
    createdAt: now,
  };

  db.prepare(
    "INSERT INTO messages (id, thread_id, role, body, chart_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(
    message.id,
    message.threadId,
    message.role,
    message.body,
    chart ? JSON.stringify(chart) : null,
    message.createdAt,
  );

  db.prepare("UPDATE threads SET updated_at = ? WHERE id = ?").run(now, threadId);

  return message;
}

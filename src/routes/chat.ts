import type { Hono } from "hono";
import { stream } from "hono/streaming";
import type { Db } from "../db.js";
import type { AppEnv } from "./pages.js";
import { encodeEvent, type AgentEvent } from "../agent/events.js";
import { runAgent } from "../agent/agent.js";
import { barChartSvg } from "../agent/charts.js";
import {
  appendMessage,
  createThread,
  getThread,
  titleFromMessage,
} from "../stores/threads.js";
import type { ChartSpec } from "../types.js";

export function registerChat(app: Hono<AppEnv>, db: Db, demoDbDir: string): void {
  app.post("/api/chat", async (c) => {
    const user = c.get("user");
    if (!user) return c.json({ error: "Sign in first" }, 401);

    let payload: { message?: unknown; threadId?: unknown };
    try {
      payload = await c.req.json();
    } catch {
      return c.json({ error: "Expected a JSON body" }, 400);
    }

    const message = typeof payload.message === "string"
      ? payload.message.trim().slice(0, 2000)
      : "";

    if (!message) return c.json({ error: "Message is required" }, 400);

    let thread = typeof payload.threadId === "string" && payload.threadId
      ? getThread(db, user.id, payload.threadId)
      : null;

    if (!thread) {
      thread = createThread(db, user.id, titleFromMessage(message));
    }

    appendMessage(db, thread.id, "user", message);

    const threadId = thread.id;

    return stream(c, async (stream) => {
      let answer = "";
      let chart: ChartSpec | null = null;

      try {
        await stream.write(encodeEvent({
          type: "thread",
          thread: { id: threadId, title: thread.title },
        }));

        for await (const event of runAgent(message, { db, demoDbDir })) {
          if (event.type === "text") answer += event.text;
          if (event.type === "chart") chart = event.chart;
          await stream.write(encodeEvent(withSvg(event)));
        }
      } catch {
        // The client closed the connection; keep whatever arrived.
      } finally {
        if (answer.trim()) {
          appendMessage(db, threadId, "assistant", answer.trim(), chart);
        }
        try {
          await stream.write(encodeEvent({ type: "done", threadId }));
        } catch {
          // Nothing left to notify.
        }
      }
    });
  });

  app.get("/api/health", (c) => c.json({ ok: true, service: "ledger" }));
}

function withSvg(event: AgentEvent): AgentEvent {
  if (event.type !== "chart") return event;
  return { ...event, svg: barChartSvg(event.chart) };
}

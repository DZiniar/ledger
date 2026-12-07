import type { ChartSpec, Thread } from "../types.js";

export type AgentEvent =
  | { type: "thread"; thread: Pick<Thread, "id" | "title"> }
  | { type: "status"; status: "thinking" | "searching" | "querying" | "writing" }
  | { type: "tool"; tool: "documents" | "sql" | "charts"; detail: string }
  | { type: "text"; text: string }
  | { type: "chart"; chart: ChartSpec; svg?: string }
  | { type: "error"; message: string }
  | { type: "done"; threadId: string };

export function encodeEvent(event: AgentEvent): string {
  return `${JSON.stringify(event)}\n`;
}

export function parseEvents(buffer: string): {
  events: AgentEvent[];
  rest: string;
} {
  const lines = buffer.split("\n");
  const rest = lines.pop() ?? "";
  const events: AgentEvent[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      events.push(JSON.parse(trimmed) as AgentEvent);
    } catch {
      // A malformed line is dropped; the stream stays usable.
    }
  }

  return { events, rest };
}

import type { ChartSpec, Message, Thread } from "../types.js";
import { barChartSvg } from "../agent/charts.js";

export function ThreadNav({ threads, activeId }: { threads: Thread[]; activeId: string | null }) {
  return (
    <aside class="thread-nav" aria-label="Conversations">
      <div class="thread-nav-head">
        <h2>Conversations</h2>
        <a class="button button-small" href="/app">New</a>
      </div>
      {threads.length === 0 ? (
        <p class="thread-empty">Nothing yet. Ask your first question.</p>
      ) : (
        <ul class="thread-list">
          {threads.map((thread) => (
            <li>
              <a
                href={`/app/${thread.id}`}
                class={thread.id === activeId ? "thread-link is-active" : "thread-link"}
              >
                <span class="thread-title">{thread.title}</span>
                <time datetime={thread.updatedAt}>{shortDate(thread.updatedAt)}</time>
              </a>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

export function MessageList({ messages }: { messages: Message[] }) {
  if (messages.length === 0) return null;

  return (
    <div class="messages">
      {messages.map((message) => (
        <article class={`message message-${message.role}`} data-message-id={message.id}>
          <div class="message-meta">
            <span class="message-role">{message.role === "user" ? "You" : "Ledger"}</span>
            <time datetime={message.createdAt}>{shortTime(message.createdAt)}</time>
          </div>
          <div class="message-body">{message.body}</div>
          {message.chart && <ChartCard chart={message.chart} />}
        </article>
      ))}
    </div>
  );
}

export function ChartCard({ chart }: { chart: ChartSpec }) {
  return (
    <figure class="chart-card">
      <figcaption>{chart.title}</figcaption>
      <div dangerouslySetInnerHTML={{ __html: barChartSvg(chart) }} />
    </figure>
  );
}

export function EmptyThread() {
  return (
    <div class="empty-thread">
      <p class="eyebrow">Workspace</p>
      <h1>Ask the workspace something.</h1>
      <p class="lead">
        Answers stream in as the agent reads a document or runs a read-only query.
        Nothing leaves the server.
      </p>
      <div class="prompt-chips" aria-label="Example questions">
        <button type="button" class="chip" data-prompt="Revenue by region">Revenue by region</button>
        <button type="button" class="chip" data-prompt="Average support response time by team">Support response times</button>
        <button type="button" class="chip" data-prompt="What does the security note say about secrets?">Security notes on secrets</button>
        <button type="button" class="chip" data-prompt="Candidates by source">Candidates by source</button>
      </div>
    </div>
  );
}

function shortDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

function shortTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

import type { DocumentRecord, Message, Thread, User } from "../types.js";
import { Layout } from "./layout.js";
import { EmptyThread, MessageList, ThreadNav } from "./components.js";

export function Landing({ user }: { user: User | null }) {
  return (
    <Layout title="Ledger — ask your data anything" user={user} active="home">
      <section class="hero">
        <div class="hero-copy">
          <p class="eyebrow">A small analytics workspace</p>
          <h1>Ask your data.<br />Read the answer.</h1>
          <p class="lead">
            Ledger turns a plain question into a document lookup, a read-only SQL
            query or a bar chart. Every reply streams in, and the whole
            conversation stays on the server.
          </p>
          <div class="hero-actions">
            <a class="button button-primary" href={user ? "/app" : "/login"}>
              {user ? "Open the workspace" : "Start a demo session"}
            </a>
            <a class="button button-quiet" href="/documents">Read the documents</a>
          </div>
          <p class="hero-note">No sign-up, no model key, no client-side framework.</p>
        </div>

        <div class="hero-panel" aria-label="Example conversation">
          <div class="panel-bar">
            <span></span><span></span><span></span>
            <em>workspace / revenue</em>
          </div>
          <div class="panel-body">
            <p class="bubble bubble-user">Revenue by region</p>
            <p class="bubble bubble-agent">Revenue by region across the demo store, all recorded orders:</p>
            <ul class="mini-list">
              <li><span>EMEA</span><strong>$48,210</strong></li>
              <li><span>Americas</span><strong>$41,880</strong></li>
              <li><span>APAC</span><strong>$33,450</strong></li>
            </ul>
            <div class="mini-bars" aria-hidden="true">
              <i style="--w: 100%"></i>
              <i style="--w: 86%"></i>
              <i style="--w: 69%"></i>
            </div>
            <p class="panel-foot">query · commerce.db · read-only</p>
          </div>
        </div>
      </section>

      <section class="feature-grid" aria-label="What it does">
        <article class="feature">
          <span class="feature-index">01</span>
          <h2>Documents first</h2>
          <p>Four bundled notes on analytics, support, security and onboarding, searched by keyword and quoted with the source title.</p>
        </article>
        <article class="feature">
          <span class="feature-index">02</span>
          <h2>SQL with a fence</h2>
          <p>Three demo databases opened read-only. One SELECT per question, comments rejected, rows capped, mutations impossible.</p>
        </article>
        <article class="feature">
          <span class="feature-index">03</span>
          <h2>Server-rendered</h2>
          <p>Hono JSX renders every page. Plain JavaScript only streams a reply into the open conversation; history needs no hydration.</p>
        </article>
      </section>

      <section class="band">
        <div>
          <p class="eyebrow">Built for the long answer</p>
          <h2>Conversations are rows, not tabs.</h2>
        </div>
        <p>
          Each question, reply and chart is written to SQLite. Reload the page,
          open a second window, or come back tomorrow: the conversation is
          exactly where it was.
        </p>
      </section>
    </Layout>
  );
}

export function LoginPage() {
  return (
    <Layout title="Sign in — Ledger" user={null}>
      <section class="auth-card">
        <p class="eyebrow">Demo session</p>
        <h1>Pick a name and step in.</h1>
        <p class="lead">
          Ledger creates a throwaway account on this server. There is no
          password and no email; the signed cookie lasts thirty days.
        </p>
        <form method="post" action="/login" class="stack">
          <label class="field">
            <span>Display name</span>
            <input name="name" type="text" maxlength={60} placeholder="Ada" autocomplete="nickname" autofocus />
          </label>
          <button class="button button-primary" type="submit">Start session</button>
        </form>
        <p class="fine-print">
          Leaving the demo clears nothing. Use “Sign out” to drop the cookie;
          the server keeps the conversations until the data directory is reset.
        </p>
      </section>
    </Layout>
  );
}

interface WorkspaceProps {
  user: User;
  threads: Thread[];
  activeThread: Thread | null;
  messages: Message[];
}

export function Workspace({ user, threads, activeThread, messages }: WorkspaceProps) {
  return (
    <Layout
      title={activeThread ? `${activeThread.title} — Ledger` : "Workspace — Ledger"}
      user={user}
      active="workspace"
    >
      <div class="workspace">
        <ThreadNav threads={threads} activeId={activeThread?.id ?? null} />
        <section class="conversation" aria-label="Conversation">
          <div class="conversation-scroll" data-scroll>
            {activeThread ? (
              <>
                <header class="conversation-head">
                  <p class="eyebrow">Conversation</p>
                  <h1>{activeThread.title}</h1>
                </header>
                <MessageList messages={messages} />
              </>
            ) : (
              <EmptyThread />
            )}
            <div class="messages" data-pending hidden></div>
          </div>

          <form class="composer" data-chat-form>
            <label class="sr-only" for="message">Question</label>
            <textarea
              id="message"
              name="message"
              rows={2}
              maxlength={2000}
              placeholder="Ask about revenue, tickets, candidates or the documents…"
              required
            ></textarea>
            <div class="composer-row">
              <span class="composer-hint">Enter to send · Shift + Enter for a new line</span>
              <button class="button button-primary" type="submit" data-send>Send</button>
            </div>
            <input type="hidden" name="threadId" value={activeThread?.id ?? ""} />
            <p class="form-error" data-error hidden></p>
          </form>
        </section>
      </div>
      <script src="/chat.js" defer></script>
    </Layout>
  );
}

export function DocumentsPage({ user, documents }: { user: User; documents: DocumentRecord[] }) {
  return (
    <Layout title="Documents — Ledger" user={user} active="documents">
      <section class="page-head">
        <p class="eyebrow">Workspace knowledge</p>
        <h1>Documents</h1>
        <p class="lead">
          These four notes are what the agent searches. They are plain Markdown
          files in the repository, loaded into SQLite by the seed script.
        </p>
      </section>
      <div class="document-grid">
        {documents.map((document) => (
          <a class="document-card" href={`/documents/${document.slug}`}>
            <h2>{document.title}</h2>
            <p>{firstParagraph(document.body)}</p>
            <span class="document-more">Read note</span>
          </a>
        ))}
      </div>
    </Layout>
  );
}

export function DocumentPage({ user, document }: { user: User; document: DocumentRecord }) {
  return (
    <Layout title={`${document.title} — Ledger`} user={user} active="documents">
      <article class="document-page">
        <a class="back-link" href="/documents">← All documents</a>
        <p class="eyebrow">Workspace document</p>
        <h1>{document.title}</h1>
        <div class="prose">{document.body}</div>
      </article>
    </Layout>
  );
}

function firstParagraph(body: string): string {
  const paragraph = body.split(/\n{2,}/).find((part) => part.trim() && !part.startsWith("## "));
  const text = (paragraph ?? body).replace(/^#+\s+/gm, "").trim();
  return text.length > 180 ? `${text.slice(0, 177).trimEnd()}…` : text;
}

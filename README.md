# Ledger

A small, server-rendered analytics workspace. Ask a question in plain English;
the agent searches the bundled documents, runs a read-only SQL query against one
of three demo databases, and streams the answer back with a bar chart when the
result has categories and numbers.

No client framework, no build step in the browser, no model key required. The
agent is deterministic and local, so the demo always answers.

```
┌──────────────────────────────┐
│ Hono JSX pages               │  landing · login · workspace · documents
│  session cookie (HMAC)       │
└──────────────┬───────────────┘
               │ POST /api/chat (NDJSON)
┌──────────────▼───────────────┐
│ local agent                  │  status → tool → text → chart → done
│  documents · SQL · charts    │
└──────────────┬───────────────┘
               │ read-only
┌──────────────▼───────────────┐
│ SQLite                       │  ledger.db + commerce/support/recruiting
└──────────────────────────────┘
```

## What it shows

- **Server rendering with Hono JSX.** Pages, conversation history and charts are
  HTML on first paint. Plain JavaScript is only used to append a streaming
  reply to the open thread.
- **A narrow event protocol.** `POST /api/chat` returns NDJSON with `thread`,
  `status`, `tool`, `text`, `chart`, `error` and `done` events. The same shapes
  are used by the stream route and the browser client.
- **A real SQL boundary.** Demo databases are opened `readonly` with
  `query_only`, the guard accepts one `SELECT`/`WITH` statement, rejects
  comments, stacked statements and mutating keywords even before the database
  refuses them.
- **Sessions without a framework.** A signed, HTTP-only cookie carries the user
  id and expiry. No password, no OAuth, no session table.
- **Persistence first.** Users, threads, messages, charts and documents live in
  SQLite; the agent receives only the current message and reads the rest from
  the store.

## Quick start

```bash
npm install
npm run seed      # documents + three demo databases
npm run dev       # http://localhost:3400
```

Create a demo session from `/login`, then try:

- “Revenue by region”
- “Average support response time by team”
- “Candidates by source”
- “What does the security note say about secrets?”

Seeded databases are intentionally small: 64 orders, 48 tickets and 40
candidates, generated from fixed seeds so a question always returns the same
numbers.

## Configuration

Copy `.env.example` to `.env` if you want to change the defaults:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3400` | HTTP port |
| `DATABASE_PATH` | `./data/ledger.db` | Workspace and document store |
| `DEMO_DB_DIR` | `./data/demo` | The three read-only demo databases |
| `SESSION_SECRET` | dev fallback | Cookie signing key; required in production |

The process refuses to start in production without `SESSION_SECRET`.

## Routes

| Route | Purpose |
| --- | --- |
| `GET /` | Landing page |
| `POST /login`, `POST /logout` | Demo session lifecycle |
| `GET /app`, `GET /app/:threadId` | Workspace and saved conversation |
| `GET /documents`, `GET /documents/:slug` | Bundled notes |
| `POST /api/chat` | NDJSON reply stream |
| `GET /api/health` | Health check |

## Tests

```bash
npm run lint     # oxlint
npm test         # vitest: sessions, SQL guard, charts, agent, stores
npm run build    # tsc --noEmit
```

The SQL tests cover the guard and a real read-only handle. The agent tests run
against a temporary SQLite database and a temporary demo directory, so no seed
step is needed.

## Docker

```bash
docker compose up --build
```

The compose file mounts `./data` so conversations survive a restart and expects
`SESSION_SECRET` in the environment.

## License

MIT.

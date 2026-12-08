# Contributing

## Setup

```bash
npm install
npm run seed
npm run dev
```

The seed step is idempotent: it resets the three demo databases and upserts the
documents. It never touches existing conversations.

## Before a commit

```bash
npm run lint
npm test
npm run build
```

All three run in CI. A change that alters an answer should add or update a test
in `test/`.

## Rules

- Conventional Commits, one meaningful change per commit.
- Keep the SQL guard strict. New tool queries go in `src/agent/agent.ts` and
  must stay read-only.
- Add no dependency for something Hono JSX or the standard library already
  does.
- Do not commit `data/`, `.env` files or `node_modules`.
- User-facing copy is English, sentence case, no exclamation marks.

## Structure

| Path | Responsibility |
| --- | --- |
| `src/app.tsx` | Hono app, static files, 404 |
| `src/routes/pages.tsx` | Session pages and document pages |
| `src/routes/chat.ts` | NDJSON stream and health check |
| `src/agent/` | Event shapes, intent routing, SQL guard, charts |
| `src/stores/` | Users, threads, messages, documents |
| `src/views/` | Hono JSX layout and pages |
| `public/` | One stylesheet, one streaming client |
| `content/` | Markdown documents loaded by the seed script |

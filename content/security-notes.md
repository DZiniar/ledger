# Security notes

## Secrets

Secrets live in the environment, never in the repository. `.env` files are
ignored, examples contain placeholder values only, and the session secret is
required in production. A missing secret must stop the process instead of
falling back to a default.

## Sessions

Sessions are signed cookies with a thirty-day lifetime. The cookie is HTTP-only
and same-site. There is no server-side session table because the demo has no
revocation requirement; a real deployment should add one before it grows users.

## Data access

The agent can read the three demo databases and the bundled documents. Database
handles are opened read-only, with `query_only` enabled. The SQL guard accepts a
single statement that starts with `SELECT` or `WITH`, rejects comments,
semicolons in the middle of the statement and every mutating keyword.

## Reporting

Report a suspected issue privately before opening a public issue. Do not paste
customer data into a ticket; describe the shape of the problem instead.

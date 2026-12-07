import Database from "better-sqlite3";
import { join } from "node:path";
import type { SqlResult } from "../types.js";

export const DEMO_DATABASES = ["commerce", "support", "recruiting"] as const;
export type DemoDatabase = (typeof DEMO_DATABASES)[number];

const FORBIDDEN =
  /(^|[^a-z])(insert|update|delete|drop|alter|create|attach|detach|pragma|vacuum|reindex|replace|trigger|begin|commit|rollback|load_extension)([^a-z]|$)/i;

export function isReadOnlySelect(sql: string): boolean {
  const trimmed = sql.trim();
  if (!trimmed) return false;
  if (!/^(select|with)\b/i.test(trimmed)) return false;

  const withoutTrailing = trimmed.replace(/;\s*$/, "");
  if (withoutTrailing.includes(";")) return false;
  if (withoutTrailing.includes("--") || withoutTrailing.includes("/*")) return false;

  // Keywords inside string literals and quoted identifiers are data, not SQL.
  const bare = stripQuoted(withoutTrailing);
  if (FORBIDDEN.test(bare)) return false;

  return true;
}

function stripQuoted(sql: string): string {
  return sql
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"(?:[^"]|"")*"/g, '""')
    .replace(/`[^`]*`/g, "``");
}

export function openDemoDatabase(
  directory: string,
  name: DemoDatabase,
): Database.Database {
  const db = new Database(join(directory, `${name}.db`), {
    readonly: true,
    fileMustExist: true,
  });
  db.pragma("query_only = ON");
  return db;
}

export function runReadOnlyQuery(
  db: Database.Database,
  sql: string,
  limit = 50,
): SqlResult {
  if (!isReadOnlySelect(sql)) {
    throw new Error("Only a single read-only SELECT statement is allowed");
  }

  const statement = db.prepare(sql);
  const rows = statement.all() as Array<Record<string, string | number | null>>;
  const columns = statement.columns().map((column) => column.name);

  return {
    columns,
    rows: rows.slice(0, limit),
  };
}

export function formatCell(value: string | number | null): string {
  if (value === null) return "—";
  if (typeof value === "number") {
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }
  return value;
}

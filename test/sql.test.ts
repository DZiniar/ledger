import Database from "better-sqlite3";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  formatCell,
  isReadOnlySelect,
  openDemoDatabase,
  runReadOnlyQuery,
} from "../src/agent/sql.js";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("isReadOnlySelect", () => {
  it("accepts a single select", () => {
    expect(isReadOnlySelect("SELECT region, COUNT(*) FROM orders GROUP BY region")).toBe(true);
    expect(isReadOnlySelect("  select 1  ")).toBe(true);
    expect(isReadOnlySelect("WITH rows AS (SELECT 1) SELECT * FROM rows")).toBe(true);
  });

  it("accepts one trailing semicolon", () => {
    expect(isReadOnlySelect("SELECT 1;")).toBe(true);
  });

  it("rejects stacked statements", () => {
    expect(isReadOnlySelect("SELECT 1; DROP TABLE orders")).toBe(false);
    expect(isReadOnlySelect("SELECT 1;")).toBe(true);
    expect(isReadOnlySelect("SELECT 1;;")).toBe(false);
  });

  it("rejects every mutating keyword", () => {
    for (const keyword of ["insert", "update", "delete", "drop", "alter", "create", "attach", "pragma", "vacuum"]) {
      expect(isReadOnlySelect(`SELECT 1 WHERE '${keyword}' = '${keyword}'`)).toBe(true);
      expect(isReadOnlySelect(`${keyword} into orders values (1)`)).toBe(false);
    }
    expect(isReadOnlySelect("WITH x AS (DELETE FROM orders RETURNING *) SELECT * FROM x")).toBe(false);
  });

  it("rejects comments that could hide a statement", () => {
    expect(isReadOnlySelect("SELECT 1 -- trailing")).toBe(false);
    expect(isReadOnlySelect("SELECT /* hidden */ 1")).toBe(false);
  });

  it("rejects empty input and non-select statements", () => {
    expect(isReadOnlySelect("   ")).toBe(false);
    expect(isReadOnlySelect("EXPLAIN SELECT 1")).toBe(false);
  });
});

describe("runReadOnlyQuery", () => {
  it("returns columns and caps rows", () => {
    const db = new Database(":memory:");
    db.exec("CREATE TABLE numbers (value INTEGER)");
    for (let index = 1; index <= 80; index += 1) {
      db.prepare("INSERT INTO numbers (value) VALUES (?)").run(index);
    }

    const result = runReadOnlyQuery(db, "SELECT value FROM numbers ORDER BY value", 10);

    expect(result.columns).toEqual(["value"]);
    expect(result.rows).toHaveLength(10);
    expect(result.rows[0]).toEqual({ value: 1 });
    db.close();
  });

  it("refuses a mutating statement", () => {
    const db = new Database(":memory:");
    db.exec("CREATE TABLE numbers (value INTEGER)");
    expect(() => runReadOnlyQuery(db, "DELETE FROM numbers")).toThrow(/read-only/);
    db.close();
  });
});

describe("openDemoDatabase", () => {
  it("opens an existing database read-only", () => {
    const dir = mkdtempSync(join(tmpdir(), "ledger-sql-"));
    tempDirs.push(dir);
    const path = join(dir, "commerce.db");

    const writer = new Database(path);
    writer.exec("CREATE TABLE orders (id INTEGER); INSERT INTO orders VALUES (1)");
    writer.close();

    const db = openDemoDatabase(dir, "commerce");
    expect(db.prepare("SELECT COUNT(*) AS count FROM orders").get()).toEqual({ count: 1 });
    expect(() => db.prepare("DELETE FROM orders").run()).toThrow();
    db.close();
  });

  it("fails when the database is missing", () => {
    const dir = mkdtempSync(join(tmpdir(), "ledger-sql-"));
    tempDirs.push(dir);
    expect(() => openDemoDatabase(dir, "support")).toThrow();
  });
});

describe("formatCell", () => {
  it("formats numbers and nulls", () => {
    expect(formatCell(null)).toBe("—");
    expect(formatCell(7)).toBe("7");
    expect(formatCell(7.256)).toBe("7.26");
    expect(formatCell("EMEA")).toBe("EMEA");
  });
});

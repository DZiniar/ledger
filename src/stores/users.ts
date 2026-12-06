import type { Db } from "../db.js";
import { newId } from "../auth.js";
import type { User } from "../types.js";

interface UserRow {
  id: string;
  name: string;
  created_at: string;
}

function toUser(row: UserRow): User {
  return { id: row.id, name: row.name, createdAt: row.created_at };
}

export function createGuestUser(db: Db, name: string): User {
  const clean = name.trim().slice(0, 60) || "Guest";
  const user: User = {
    id: newId("usr"),
    name: clean,
    createdAt: new Date().toISOString(),
  };

  db.prepare(
    "INSERT INTO users (id, name, created_at) VALUES (?, ?, ?)",
  ).run(user.id, user.name, user.createdAt);

  return user;
}

export function getUser(db: Db, id: string): User | null {
  const row = db
    .prepare("SELECT id, name, created_at FROM users WHERE id = ?")
    .get(id) as UserRow | undefined;
  return row ? toUser(row) : null;
}

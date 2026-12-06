import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "ledger_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function signature(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function signSession(
  secret: string,
  userId: string,
  now: number = Date.now(),
): string {
  const expires = now + SESSION_TTL_MS;
  const payload = `${userId}.${expires}`;
  return `${payload}.${signature(secret, payload)}`;
}

export function verifySession(
  secret: string,
  value: string | undefined,
  now: number = Date.now(),
): string | null {
  if (!value) return null;

  const lastDot = value.lastIndexOf(".");
  if (lastDot === -1) return null;

  const payload = value.slice(0, lastDot);
  const provided = value.slice(lastDot + 1);
  const expected = signature(secret, payload);

  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (providedBuffer.length !== expectedBuffer.length) return null;
  if (!timingSafeEqual(providedBuffer, expectedBuffer)) return null;

  const [userId, expiresRaw] = payload.split(".");
  const expires = Number(expiresRaw);
  if (!userId || !Number.isFinite(expires) || expires < now) return null;

  return userId;
}

export function newId(prefix: string): string {
  return `${prefix}_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
}

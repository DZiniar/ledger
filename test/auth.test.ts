import { describe, expect, it } from "vitest";
import { signSession, verifySession } from "../src/auth.js";

const SECRET = "test-secret";

describe("sessions", () => {
  it("round-trips a signed user id", () => {
    const cookie = signSession(SECRET, "usr_123", 1_000);
    expect(verifySession(SECRET, cookie, 2_000)).toBe("usr_123");
  });

  it("rejects a tampered payload", () => {
    const cookie = signSession(SECRET, "usr_123", 1_000);
    const [userId, expires, signature] = cookie.split(".");
    expect(verifySession(SECRET, `usr_999.${expires}.${signature}`, 2_000)).toBeNull();
    expect(userId).toBe("usr_123");
  });

  it("rejects a cookie signed with another secret", () => {
    const cookie = signSession("other-secret", "usr_123", 1_000);
    expect(verifySession(SECRET, cookie, 2_000)).toBeNull();
  });

  it("rejects an expired cookie", () => {
    const cookie = signSession(SECRET, "usr_123", 1_000);
    expect(verifySession(SECRET, cookie, 1_000 + 31 * 24 * 60 * 60 * 1000)).toBeNull();
  });

  it("rejects empty and malformed values", () => {
    expect(verifySession(SECRET, undefined, 1_000)).toBeNull();
    expect(verifySession(SECRET, "nonsense", 1_000)).toBeNull();
    expect(verifySession(SECRET, "usr_123.", 1_000)).toBeNull();
  });
});

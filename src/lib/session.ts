import { createHmac, timingSafeEqual } from "node:crypto";

import { SESSION_COOKIE } from "./session-cookie";

export { SESSION_COOKIE };

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type SessionPayload = {
  userId: string;
  /** Expiry as epoch milliseconds. */
  exp: number;
};

/**
 * Read lazily rather than at module load: reading at import time would crash
 * `next build` on machines that legitimately have no secret set.
 */
function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET is missing or shorter than 32 characters. " +
        "Generate one with `openssl rand -base64 32` — see .env.example.",
    );
  }
  return secret;
}

function signBody(body: string): Buffer {
  return createHmac("sha256", getSecret()).update(body).digest();
}

/**
 * Mints `<base64url(payload)>.<base64url(hmac)>`.
 *
 * This is a signed cookie, not an encrypted one: the payload is readable by
 * the client. That's acceptable because the payload is only a seeded user id,
 * which the login screen hands out anyway. The signature is what stops a user
 * editing the cookie to impersonate someone else.
 */
export function createSessionToken(userId: string, now = Date.now()): string {
  const payload: SessionPayload = {
    userId,
    exp: now + SESSION_MAX_AGE_SECONDS * 1000,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${signBody(body).toString("base64url")}`;
}

/**
 * Returns the payload only for a token whose signature we minted and which has
 * not expired. Returns null for every failure mode rather than throwing, so a
 * malformed cookie logs the user out instead of 500ing the request.
 */
export function verifySessionToken(
  token: string | undefined | null,
  now = Date.now(),
): SessionPayload | null {
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  if (!body || !signature) return null;

  const expected = signBody(body);
  const actual = Buffer.from(signature, "base64url");

  // timingSafeEqual throws on length mismatch, so compare lengths first.
  if (actual.length !== expected.length) return null;
  if (!timingSafeEqual(actual, expected)) return null;

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    typeof (payload as SessionPayload).userId !== "string" ||
    typeof (payload as SessionPayload).exp !== "number"
  ) {
    return null;
  }

  const session = payload as SessionPayload;
  if (now >= session.exp) return null;

  return session;
}

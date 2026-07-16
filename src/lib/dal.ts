import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { prisma } from "./db";
import { SESSION_COOKIE, verifySessionToken } from "./session";

/**
 * The Data Access Layer. Every read/write of a document goes through
 * `authorizeDocument` here — the proxy is only an optimistic redirect and is
 * explicitly NOT the security boundary (see proxy.ts).
 */

export type SessionUser = { id: string; name: string; email: string };

/** cache() dedupes this within a single render pass / request. */
export const getSession = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
});

/**
 * Resolves the cookie's user id against the database. A validly-signed cookie
 * for a since-deleted user must not authenticate anyone, so presence of a
 * signature is not sufficient.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const session = await getSession();
  if (!session) return null;

  return prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true },
  });
});

/** For pages: bounce to /login when unauthenticated. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export type DocumentRecord = {
  id: string;
  title: string;
  content: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type DocumentAuthz =
  | { ok: true; role: "owner" | "shared"; document: DocumentRecord }
  | { ok: false; reason: "not-found" }
  | { ok: false; reason: "forbidden" };

/**
 * The single source of truth for "may this user touch this document".
 * Every route handler and page goes through here; nothing re-implements the
 * ownership/share check locally.
 *
 * Deliberately distinguishes "not-found" (404) from "forbidden" (403). The
 * stricter option is to return 404 for both so an attacker can't confirm that
 * a document id exists. We return a real 403 because the brief requires it,
 * and the leak is narrow: ids are cuids, so they can't be enumerated. See
 * ARCHITECTURE.md.
 */
export async function authorizeDocument(
  documentId: string,
  userId: string,
): Promise<DocumentAuthz> {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      title: true,
      content: true,
      ownerId: true,
      createdAt: true,
      updatedAt: true,
      shares: {
        where: { sharedWithUserId: userId },
        select: { id: true },
      },
    },
  });

  if (!document) return { ok: false, reason: "not-found" };

  const { shares, ...record } = document;

  if (record.ownerId === userId) return { ok: true, role: "owner", document: record };
  if (shares.length > 0) return { ok: true, role: "shared", document: record };

  return { ok: false, reason: "forbidden" };
}

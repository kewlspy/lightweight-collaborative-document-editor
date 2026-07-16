import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createSessionToken, SESSION_COOKIE } from "@/lib/session";

/**
 * Access-control tests.
 *
 * These exercise the real route handlers against the real database rather than
 * mocking Prisma. A mocked-out authorization test proves only that the mock was
 * configured correctly; the bug worth catching here — "a stranger can read
 * someone else's document" — lives in the interaction between the query, the
 * session, and the HTTP mapping. So the only thing faked is the cookie jar.
 */

/** Set per-test to control who `cookies()` reports as signed in. */
let currentCookieValue: string | undefined;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === SESSION_COOKIE && currentCookieValue !== undefined
        ? { name, value: currentCookieValue }
        : undefined,
  }),
}));

/**
 * `cache()` from React memoizes per render pass. Outside a render there is no
 * pass to scope to, so it would hold the first user's session for the whole
 * file and every test after the first would silently run as Alice.
 */
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, cache: <T,>(fn: T) => fn };
});

const { GET, PATCH, DELETE } = await import("@/app/api/documents/[id]/route");
const { POST: SHARE } = await import("@/app/api/documents/[id]/shares/route");
const { prisma } = await import("@/lib/db");

function signIn(userId: string | null) {
  currentCookieValue = userId === null ? undefined : createSessionToken(userId);
}

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

function req(url = "http://test/api", init?: RequestInit) {
  return new Request(url, init);
}

function jsonReq(body: unknown) {
  return req("http://test/api", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

let owner: { id: string };
let collaborator: { id: string };
let stranger: { id: string };
let doc: { id: string };

beforeAll(async () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  // Dedicated users per run so the suite is safe to run repeatedly, in
  // parallel with a dev server, and against the seeded demo data.
  [owner, collaborator, stranger] = await Promise.all([
    prisma.user.create({
      data: { name: "Test Owner", email: `owner-${suffix}@test.local` },
    }),
    prisma.user.create({
      data: { name: "Test Collaborator", email: `collab-${suffix}@test.local` },
    }),
    prisma.user.create({
      data: { name: "Test Stranger", email: `stranger-${suffix}@test.local` },
    }),
  ]);

  doc = await prisma.document.create({
    data: {
      title: "Access control fixture",
      content: "<p>secret</p>",
      ownerId: owner.id,
      shares: { create: { sharedWithUserId: collaborator.id, permission: "EDIT" } },
    },
  });
});

afterAll(async () => {
  // Documents and shares cascade from the user rows.
  await prisma.user.deleteMany({
    where: { id: { in: [owner.id, collaborator.id, stranger.id] } },
  });
  await prisma.$disconnect();
});

describe("GET /api/documents/:id", () => {
  it("lets the owner read their own document", async () => {
    signIn(owner.id);
    const res = await GET(req(), params(doc.id));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ role: "owner", id: doc.id });
  });

  it("lets a user the document is shared with read it", async () => {
    signIn(collaborator.id);
    const res = await GET(req(), params(doc.id));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ role: "shared" });
  });

  it("rejects a signed-in user who is neither owner nor shared-with, with 403", async () => {
    signIn(stranger.id);
    const res = await GET(req(), params(doc.id));
    expect(res.status).toBe(403);
  });

  it("rejects an unauthenticated request with 401", async () => {
    signIn(null);
    const res = await GET(req(), params(doc.id));
    expect(res.status).toBe(401);
  });

  it("rejects a tampered cookie with 401", async () => {
    currentCookieValue = `${createSessionToken(owner.id).split(".")[0]}.forged-signature`;
    const res = await GET(req(), params(doc.id));
    expect(res.status).toBe(401);
  });

  it("returns 404 for a document that does not exist", async () => {
    signIn(owner.id);
    const res = await GET(req(), params("no-such-document-id"));
    expect(res.status).toBe(404);
  });
});

describe("PATCH /api/documents/:id", () => {
  it("lets a shared user edit", async () => {
    signIn(collaborator.id);
    const res = await PATCH(jsonReq({ content: "<p>edited by collaborator</p>" }), params(doc.id));
    expect(res.status).toBe(200);
  });

  it("does not let a stranger write, and leaves content untouched", async () => {
    signIn(stranger.id);
    const res = await PATCH(jsonReq({ content: "<p>pwned</p>" }), params(doc.id));
    expect(res.status).toBe(403);

    const after = await prisma.document.findUniqueOrThrow({ where: { id: doc.id } });
    expect(after.content).not.toContain("pwned");
  });

  it("rejects an empty title with 400", async () => {
    signIn(owner.id);
    const res = await PATCH(jsonReq({ title: "   " }), params(doc.id));
    expect(res.status).toBe(400);
  });

  it("strips script tags from saved content", async () => {
    signIn(owner.id);
    const res = await PATCH(
      jsonReq({ content: "<p>ok</p><script>alert(1)</script>" }),
      params(doc.id),
    );
    expect(res.status).toBe(200);

    const after = await prisma.document.findUniqueOrThrow({ where: { id: doc.id } });
    expect(after.content).not.toContain("script");
    expect(after.content).toContain("<p>ok</p>");
  });
});

describe("DELETE /api/documents/:id", () => {
  it("does not let a shared collaborator delete the document", async () => {
    signIn(collaborator.id);
    const res = await DELETE(req(), params(doc.id));
    expect(res.status).toBe(403);

    const still = await prisma.document.findUnique({ where: { id: doc.id } });
    expect(still).not.toBeNull();
  });

  it("does not let a stranger delete the document", async () => {
    signIn(stranger.id);
    const res = await DELETE(req(), params(doc.id));
    expect(res.status).toBe(403);
  });
});

describe("POST /api/documents/:id/shares", () => {
  it("does not let a shared collaborator re-share the document onwards", async () => {
    signIn(collaborator.id);
    const res = await SHARE(
      req("http://test/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: stranger.id }),
      }),
      params(doc.id),
    );
    expect(res.status).toBe(403);

    const share = await prisma.documentShare.findFirst({
      where: { documentId: doc.id, sharedWithUserId: stranger.id },
    });
    expect(share).toBeNull();
  });

  it("lets the owner share, after which the recipient can read", async () => {
    signIn(owner.id);
    const res = await SHARE(
      req("http://test/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: stranger.id }),
      }),
      params(doc.id),
    );
    expect(res.status).toBe(201);

    // The formerly-forbidden user can now read it — proves the 403 above was
    // really about the share, not an unrelated failure.
    signIn(stranger.id);
    const read = await GET(req(), params(doc.id));
    expect(read.status).toBe(200);
  });
});

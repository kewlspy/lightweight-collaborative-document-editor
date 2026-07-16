import { NextResponse } from "next/server";

import { apiError, parseJson, requireApiUser, zodError } from "@/lib/api";
import { authorizeDocument } from "@/lib/dal";
import { prisma } from "@/lib/db";
import { createShareSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

/**
 * Share management is owner-only. A collaborator who was shared a document
 * must not be able to re-share it onwards, so these handlers check
 * `role === "owner"` rather than merely having access.
 */
async function requireOwner(documentId: string, userId: string) {
  const authz = await authorizeDocument(documentId, userId);

  if (!authz.ok) {
    return {
      response:
        authz.reason === "not-found"
          ? apiError(404, "Document not found.")
          : apiError(403, "You do not have access to this document."),
    };
  }
  if (authz.role !== "owner") {
    return { response: apiError(403, "Only the owner can manage sharing.") };
  }
  return { authz };
}

/** GET — who this document is shared with, plus who it could still be shared with. */
export async function GET(_request: Request, { params }: Params) {
  const { user, response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
  const owner = await requireOwner(id, user.id);
  if (owner.response) return owner.response;

  const [shares, candidates] = await Promise.all([
    prisma.documentShare.findMany({
      where: { documentId: id },
      select: {
        id: true,
        permission: true,
        sharedWithUser: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.user.findMany({
      where: {
        id: { not: user.id },
        sharedWithMe: { none: { documentId: id } },
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true },
    }),
  ]);

  return NextResponse.json({ shares, candidates });
}

/** POST — share with another user. */
export async function POST(request: Request, { params }: Params) {
  const { user, response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
  const owner = await requireOwner(id, user.id);
  if (owner.response) return owner.response;

  const body = await parseJson(request);
  if (body === undefined) return apiError(400, "Request body must be valid JSON.");

  const parsed = createShareSchema.safeParse(body);
  if (!parsed.success) return zodError(parsed.error);

  if (parsed.data.userId === user.id) {
    return apiError(400, "You already own this document.");
  }

  const recipient = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: { id: true, name: true, email: true },
  });
  if (!recipient) return apiError(404, "That user does not exist.");

  // Idempotent: re-sharing with the same user is a no-op rather than a 500 on
  // the (documentId, sharedWithUserId) unique constraint.
  const share = await prisma.documentShare.upsert({
    where: {
      documentId_sharedWithUserId: { documentId: id, sharedWithUserId: recipient.id },
    },
    update: {},
    create: { documentId: id, sharedWithUserId: recipient.id, permission: "EDIT" },
    select: {
      id: true,
      permission: true,
      sharedWithUser: { select: { id: true, name: true, email: true } },
    },
  });

  return NextResponse.json(share, { status: 201 });
}

/** DELETE ?userId=... — revoke a share. */
export async function DELETE(request: Request, { params }: Params) {
  const { user, response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
  const owner = await requireOwner(id, user.id);
  if (owner.response) return owner.response;

  const userId = new URL(request.url).searchParams.get("userId");
  if (!userId) return apiError(400, "Missing `userId` query parameter.");

  await prisma.documentShare.deleteMany({
    where: { documentId: id, sharedWithUserId: userId },
  });

  return new NextResponse(null, { status: 204 });
}

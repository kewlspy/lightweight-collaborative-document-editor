import { NextResponse } from "next/server";

import { apiError, parseJson, requireApiUser, zodError } from "@/lib/api";
import { sanitizeDocumentHtml } from "@/lib/content";
import { authorizeDocument } from "@/lib/dal";
import { prisma } from "@/lib/db";
import { updateDocumentSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

/**
 * Maps the DAL's decision onto HTTP. This is the behaviour the access-control
 * test pins: 403 for a signed-in user with no relationship to the document,
 * 404 only when it genuinely doesn't exist.
 */
function denial(reason: "not-found" | "forbidden") {
  return reason === "not-found"
    ? apiError(404, "Document not found.")
    : apiError(403, "You do not have access to this document.");
}

/** GET /api/documents/:id — owner or shared-with only. */
export async function GET(_request: Request, { params }: Params) {
  const { user, response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
  const authz = await authorizeDocument(id, user.id);
  if (!authz.ok) return denial(authz.reason);

  return NextResponse.json({ ...authz.document, role: authz.role });
}

/** PATCH /api/documents/:id — rename and/or autosave. Owner or shared-with. */
export async function PATCH(request: Request, { params }: Params) {
  const { user, response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
  const authz = await authorizeDocument(id, user.id);
  if (!authz.ok) return denial(authz.reason);

  const body = await parseJson(request);
  if (body === undefined) return apiError(400, "Request body must be valid JSON.");

  const parsed = updateDocumentSchema.safeParse(body);
  if (!parsed.success) return zodError(parsed.error);

  const updated = await prisma.document.update({
    where: { id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.content !== undefined
        ? { content: sanitizeDocumentHtml(parsed.data.content) }
        : {}),
    },
    select: { id: true, title: true, updatedAt: true },
  });

  return NextResponse.json(updated);
}

/**
 * DELETE /api/documents/:id — owner only.
 *
 * A shared collaborator can edit but must not be able to destroy someone
 * else's document, so this is deliberately stricter than GET/PATCH.
 */
export async function DELETE(_request: Request, { params }: Params) {
  const { user, response } = await requireApiUser();
  if (response) return response;

  const { id } = await params;
  const authz = await authorizeDocument(id, user.id);
  if (!authz.ok) return denial(authz.reason);

  if (authz.role !== "owner") {
    return apiError(403, "Only the owner can delete this document.");
  }

  // Shares cascade via onDelete: Cascade in the schema.
  await prisma.document.delete({ where: { id } });

  return new NextResponse(null, { status: 204 });
}

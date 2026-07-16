import { NextResponse } from "next/server";

import { apiError, parseJson, requireApiUser, zodError } from "@/lib/api";
import { sanitizeDocumentHtml } from "@/lib/content";
import { prisma } from "@/lib/db";
import { createDocumentSchema } from "@/lib/validation";

/** GET /api/documents — the caller's own documents plus ones shared with them. */
export async function GET() {
  const { user, response } = await requireApiUser();
  if (response) return response;

  const [owned, shared] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, updatedAt: true },
    }),
    prisma.document.findMany({
      where: { shares: { some: { sharedWithUserId: user.id } } },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        updatedAt: true,
        owner: { select: { name: true } },
      },
    }),
  ]);

  return NextResponse.json({ owned, shared });
}

/** POST /api/documents — create a document owned by the caller. */
export async function POST(request: Request) {
  const { user, response } = await requireApiUser();
  if (response) return response;

  const body = await parseJson(request);
  if (body === undefined) return apiError(400, "Request body must be valid JSON.");

  const parsed = createDocumentSchema.safeParse(body);
  if (!parsed.success) return zodError(parsed.error);

  const document = await prisma.document.create({
    data: {
      title: parsed.data.title,
      content: sanitizeDocumentHtml(parsed.data.content ?? ""),
      ownerId: user.id,
    },
    select: { id: true, title: true, updatedAt: true },
  });

  return NextResponse.json(document, { status: 201 });
}

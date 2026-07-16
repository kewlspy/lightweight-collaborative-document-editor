import { forbidden, notFound } from "next/navigation";

import { DocumentEditor } from "@/components/document-editor";
import { authorizeDocument, requireUser } from "@/lib/dal";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * The page re-runs the same DAL authorization the API uses. The proxy only
 * checks that *a* session cookie exists, so this is what actually stops one
 * user opening another user's document by pasting the URL.
 */
export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;

  const authz = await authorizeDocument(id, user.id);
  if (!authz.ok) {
    if (authz.reason === "not-found") notFound();
    forbidden();
  }

  const owner = await prisma.user.findUnique({
    where: { id: authz.document.ownerId },
    select: { name: true },
  });

  return (
    <DocumentEditor
      documentId={authz.document.id}
      initialTitle={authz.document.title}
      initialContent={authz.document.content}
      role={authz.role}
      ownerName={owner?.name ?? "Unknown"}
    />
  );
}

import Link from "next/link";

import { logout } from "@/app/actions/auth";
import { CreateDocumentButton } from "@/components/create-document-button";
import { UploadDocumentButton } from "@/components/upload-document-button";
import { htmlToExcerpt } from "@/lib/content";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

type Card = {
  id: string;
  title: string;
  content: string;
  updatedAt: Date;
  ownerName?: string;
};

function DocumentCard({ doc, kind }: { doc: Card; kind: "owned" | "shared" }) {
  const excerpt = htmlToExcerpt(doc.content);

  return (
    <Link
      href={`/documents/${doc.id}`}
      className="group flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 hover:shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="line-clamp-2 font-medium text-slate-900 group-hover:underline">
          {doc.title}
        </h3>
        {kind === "shared" && (
          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
            Shared
          </span>
        )}
      </div>

      <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm text-slate-500">
        {excerpt || <span className="italic text-slate-400">Empty document</span>}
      </p>

      <p className="mt-3 text-xs text-slate-400">
        {kind === "shared" && doc.ownerName ? `${doc.ownerName} · ` : ""}
        Edited {formatDate(doc.updatedAt)}
      </p>
    </Link>
  );
}

function EmptyState({ message, hint }: { message: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white/50 p-8 text-center">
      <p className="text-sm font-medium text-slate-600">{message}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

export default async function DocumentsPage() {
  const user = await requireUser();

  const [owned, shared] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, content: true, updatedAt: true },
    }),
    prisma.document.findMany({
      where: { shares: { some: { sharedWithUserId: user.id } } },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        content: true,
        updatedAt: true,
        owner: { select: { name: true } },
      },
    }),
  ]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Collab Docs</h1>
            <p className="text-xs text-slate-500">
              Signed in as {user.name} ({user.email})
            </p>
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="cursor-pointer rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 transition hover:bg-slate-50"
            >
              Switch user
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <CreateDocumentButton />
          <UploadDocumentButton />
        </div>

        <section aria-labelledby="my-docs">
          <h2 id="my-docs" className="mb-3 text-sm font-semibold text-slate-900">
            My Docs
            <span className="ml-2 font-normal text-slate-400">{owned.length}</span>
          </h2>

          {owned.length === 0 ? (
            <EmptyState
              message="You don't have any documents yet."
              hint="Create one, or upload a .txt / .md file to get started."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {owned.map((doc) => (
                <DocumentCard key={doc.id} doc={doc} kind="owned" />
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="shared-docs" className="mt-10">
          <h2 id="shared-docs" className="mb-3 text-sm font-semibold text-slate-900">
            Shared with me
            <span className="ml-2 font-normal text-slate-400">{shared.length}</span>
          </h2>

          {shared.length === 0 ? (
            <EmptyState message="Nothing has been shared with you yet." />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shared.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  doc={{ ...doc, ownerName: doc.owner.name }}
                  kind="shared"
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

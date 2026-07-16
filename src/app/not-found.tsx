import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
        404
      </p>
      <h1 className="mt-2 text-xl font-semibold text-slate-900">
        This document doesn&apos;t exist
      </h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500">
        It may have been deleted by its owner.
      </p>
      <Link
        href="/documents"
        className="mt-6 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
      >
        Back to my documents
      </Link>
    </main>
  );
}

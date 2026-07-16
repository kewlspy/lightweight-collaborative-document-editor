import Link from "next/link";

/** Rendered when a page calls forbidden() — i.e. signed in, but no access. */
export default function Forbidden() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
        403
      </p>
      <h1 className="mt-2 text-xl font-semibold text-slate-900">
        You don&apos;t have access to this document
      </h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500">
        It exists, but its owner hasn&apos;t shared it with you. Ask them to
        share it, or switch to an account that has access.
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

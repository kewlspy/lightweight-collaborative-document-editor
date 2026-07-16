import { prisma } from "@/lib/db";
import { login } from "@/app/actions/auth";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
  "missing-user": "Please choose a user to continue.",
  "unknown-user": "That user no longer exists. Pick another.",
};

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true },
  });

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold text-slate-900">Collab Docs</h1>
          <p className="mt-2 text-sm text-slate-600">
            Demo sign-in — pick a seeded user. No password required.
          </p>
        </div>

        {error && ERROR_MESSAGES[error] && (
          <p
            role="alert"
            className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {ERROR_MESSAGES[error]}
          </p>
        )}

        <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {users.length === 0 && (
            <p className="p-6 text-center text-sm text-slate-500">
              No seeded users found. Run <code className="font-mono">npm run db:seed</code>.
            </p>
          )}

          {users.map((user) => (
            <form key={user.id} action={login}>
              <input type="hidden" name="userId" value={user.id} />
              <button
                type="submit"
                className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-50 focus:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-900"
              >
                <span
                  aria-hidden
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-medium text-white"
                >
                  {initials(user.name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-900">
                    {user.name}
                  </span>
                  <span className="block truncate text-xs text-slate-500">{user.email}</span>
                </span>
                <span aria-hidden className="ml-auto text-slate-400">
                  →
                </span>
              </button>
            </form>
          ))}
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Sessions are a signed, http-only cookie. Sign in as two different users
          in two browser profiles to exercise sharing.
        </p>
      </div>
    </main>
  );
}

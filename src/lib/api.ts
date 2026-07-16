import "server-only";

import { NextResponse } from "next/server";
import type { ZodError } from "zod";

import { getCurrentUser, type SessionUser } from "./dal";

/** Uniform error envelope so the client always knows where to find the message. */
export function apiError(status: number, error: string, details?: unknown) {
  return NextResponse.json({ error, ...(details ? { details } : {}) }, { status });
}

export function zodError(error: ZodError) {
  const first = error.issues[0];
  return apiError(400, first?.message ?? "Invalid request body.", {
    issues: error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
  });
}

/**
 * Route handlers are NOT covered by the proxy matcher (see proxy.ts), so this
 * is the only thing standing between an unauthenticated request and the data.
 * Returns the user, or a 401 response to return as-is.
 */
export async function requireApiUser(): Promise<
  { user: SessionUser; response?: never } | { user?: never; response: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) return { response: apiError(401, "Not signed in.") };
  return { user };
}

export async function parseJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

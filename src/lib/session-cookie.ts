/**
 * Shared between the Edge proxy and the Node server code, so it deliberately
 * contains no crypto and no `server-only` — importing session.ts from the
 * proxy would pull node:crypto into the Edge bundle and fail to build.
 */
export const SESSION_COOKIE = "collabdocs_session";

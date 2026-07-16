import "dotenv/config";

/**
 * `server-only` throws when imported outside a React Server Component render.
 * The DAL and API helpers import it, so under Vitest it has to resolve to a
 * no-op — otherwise every access-control test fails on import rather than on
 * behaviour.
 */
import { vi } from "vitest";

vi.mock("server-only", () => ({}));

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required to run tests. Copy .env.example to .env.");
}
if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET is required to run tests. See .env.example.");
}

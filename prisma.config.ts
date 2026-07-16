import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
    // Only used by `prisma migrate dev` locally. Neon creates its own shadow
    // database automatically, and `migrate deploy` (what runs in CI/Vercel)
    // never needs one.
    shadowDatabaseUrl: process.env["SHADOW_DATABASE_URL"],
  },
});

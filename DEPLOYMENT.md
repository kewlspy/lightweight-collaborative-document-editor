# Deployment Notes

How this project gets from local code to a live URL.

> **Status: not deployed.** The build is deploy-ready and the app already runs
> against the production Neon database, but the Vercel project has not been created,
> so there is no verified live URL. See `SUBMISSION.md`.

## GitHub

1. Repo: https://github.com/kewlspy/lightweight-collaborative-document-editor
2. `.gitignore` excludes `.env` (all `.env*` except `.env.example`), `node_modules`,
   `.next`, `.vercel`, and the generated Prisma client (`src/generated/`, rebuilt by
   `postinstall`).
3. Commits are incremental per feature: schema+seed → auth/CRUD/editor/sharing/upload
   → tests+docs.
4. Deployed branch: `main`.

## Vercel

1. Link the project to the GitHub repo above; auto-deploys on push to `main`.
2. Environment variables (Project → Settings → Environment Variables), **not**
   committed:
   - `DATABASE_URL` — Neon connection string. Use the **pooled** endpoint here
     (hostname contains `-pooler`); serverless functions open many short-lived
     connections and will exhaust a direct endpoint.
   - `SESSION_SECRET` — 32+ random chars (`openssl rand -base64 32`). Use a
     *different* value from local dev.
3. Build command: default (`npm run build`), which is
   `prisma migrate deploy && next build` — this is what applies migrations at deploy
   time. `prisma generate` runs via `postinstall`.
4. Production database: Neon Postgres. SQLite doesn't persist on Vercel's serverless
   filesystem, and Turso was rejected because `prisma migrate deploy` doesn't work
   against it (see `ARCHITECTURE.md`).
5. Seed the production database once after the first successful deploy:
   `DATABASE_URL="<neon-url>" npm run db:seed` — the seed is idempotent (upserts), so
   re-running it is safe.

### Migrations note

`migrate deploy` only *applies* existing migration files; it never generates them.
New schema changes need `npx prisma migrate dev` locally (committing the generated
SQL) before a deploy can apply them.

## Post-Deploy Verification Checklist

Run in an incognito window against the live URL — not localhost:

- [ ] Login screen loads, three seeded users are selectable
- [ ] Log in as Alice, create a new document
- [ ] Apply bold/italic/underline/heading/list, reload, confirm formatting persisted
- [ ] Upload a `.txt` or `.md` file, confirm it becomes a new document
- [ ] Share a document with Carol
- [ ] Second incognito session as Carol → doc appears under "Shared with me"
- [ ] Log in as Carol fresh (before sharing) → empty state renders cleanly
- [ ] As Carol, open a document URL she has no access to → **403**, not 200
- [ ] `curl` the API directly with Carol's cookie → **403**, not 200 with data
- [ ] Confirm cookies are `Secure` in production (they are, when `NODE_ENV=production`)

## Credentials

GitHub and Vercel credentials are provided directly by the project owner and are not
stored in this repo. If a credential is needed mid-build, ask for the specific thing
(e.g. "GitHub token with `repo` scope" or "Vercel project token") rather than
guessing.

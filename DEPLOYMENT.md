# Deployment Notes

Quick reference for how this project gets from local code to a live URL.
Written so Claude Code (or a reviewer) can follow the same steps again if
needed.

## GitHub

1. Repo: [paste GitHub repo URL once created]
2. `.gitignore` excludes: `.env`, `node_modules`, `.next`, `dev.db` (local
   SQLite file), and any other local-only artifacts
3. Commits should be incremental per feature (schema → auth → CRUD →
   editor → sharing → upload → tests), not one bulk commit
4. Deployed branch: `main`

## Vercel

1. Project linked to the GitHub repo above, auto-deploys on push to `main`
2. Environment variables set in Vercel project settings (Project →
   Settings → Environment Variables), **not** committed to the repo:
   - `DATABASE_URL` — production database connection string
   - `SESSION_SECRET` — session signing secret
   - [any others added during the build]
3. Build command: `next build` (default) — confirm `prisma generate` runs
   as part of install/build (add a `postinstall` script if it doesn't
   happen automatically: `"postinstall": "prisma generate"`)
4. Production database: SQLite does not persist on Vercel's serverless
   filesystem between requests, so production uses [Turso/libSQL or Neon
   Postgres — fill in which]. Run `npx prisma migrate deploy` and the seed
   script against that production database before considering deploy done.

## Post-Deploy Verification Checklist

Run this in an incognito/private browser window against the live URL —
not localhost — before calling the deployment done:

- [ ] Login screen loads, seeded users are selectable
- [ ] Log in as Alice, create a new document
- [ ] Apply formatting (bold/italic/underline/heading/list), reload the
      page, confirm formatting persisted
- [ ] Upload a `.txt` or `.md` file, confirm it becomes a new document
- [ ] Share the document with Bob
- [ ] Open a second incognito session, log in as Bob, confirm the shared
      doc appears under "Shared with me"
- [ ] Log in as Carol (no docs), confirm the empty state renders cleanly
- [ ] Attempt to hit a document API route directly by ID as a user with no
      access — confirm a 403, not a 200 with data

## Credentials

Vercel and GitHub credentials/tokens are provided directly by [name] and
are not stored in this repo or its documentation. If Claude Code needs a
credential mid-build, it should ask for the specific thing needed (e.g.
"GitHub remote URL to push to" or "Vercel project token") rather than
guessing or fabricating one.

# Collab Docs — Collaborative Document Editor

A lightweight, Google-Docs-inspired collaborative document editor: create, edit,
format, share, and upload content into documents. Built as a scoped 4–6 hour
take-home exercise — see `ARCHITECTURE.md` for what was prioritized and cut.

## Live Demo

- **Live URL:** _not deployed — see `SUBMISSION.md` for status_
- **Walkthrough video:** see `walkthrough.txt`
- **Repo:** https://github.com/kewlspy/lightweight-collaborative-document-editor

## Test Accounts (seeded users)

No real auth — pick a user from the login screen to simulate sessions and
exercise the sharing flow.

| User  | Email (seed only)   | Notes                                                     |
|-------|---------------------|-----------------------------------------------------------|
| Alice | alice@example.com   | Owns 2 docs; sees Bob's roadmap under "Shared with me"    |
| Bob   | bob@example.com     | Owns 1 doc, already shared with Alice                     |
| Carol | carol@example.com   | Empty account — the "no docs" empty state                 |

To see the sharing flow end-to-end: log in as Bob, share his roadmap with Carol,
then switch to Carol (a second browser profile) and confirm it appears under
"Shared with me" with a `Shared` badge.

## Tech Stack

- **Frontend/Backend:** Next.js 16 (App Router), React 19, TypeScript, Node runtime
- **Editor:** TipTap 3 (ProseMirror-based)
- **Database:** Prisma 7 ORM + Postgres (Neon) — the same provider locally and in
  production, deliberately; see below
- **Auth:** Mocked — seeded users, HMAC-signed http-only session cookie, no OAuth
- **Styling:** Tailwind CSS v4
- **Testing:** Vitest
- **Deployment target:** Vercel

> **Two deviations from the original brief**, both deliberate and documented in
> `ARCHITECTURE.md`:
>
> 1. **Next.js 16, not 14.** Next 14 is ~2.75 years old and carries `npm audit`
>    highs that can't be fixed within the 14.x line. Note that Next 16 renames
>    `middleware.ts` to **`proxy.ts`** — that's why there's no middleware file.
> 2. **Postgres locally, not SQLite.** Prisma migrations are dialect-specific, so
>    a SQLite dev database and a Postgres production database mean two divergent
>    migration histories. Turso (SQLite-compatible) was the alternative, but
>    `prisma migrate deploy` is not supported against it — libSQL talks over HTTP,
>    which the migration engine can't drive. One Postgres provider for both keeps
>    a single migration history that actually deploys.

## Local Setup

You need Node 20+ and a Postgres database. A free [Neon](https://neon.tech)
project takes about a minute and needs no local install.

```bash
# 1. Clone and install
git clone https://github.com/kewlspy/lightweight-collaborative-document-editor.git
cd lightweight-collaborative-document-editor
npm install          # postinstall runs `prisma generate`

# 2. Configure environment
cp .env.example .env
#   DATABASE_URL   — your Neon connection string
#   SESSION_SECRET — openssl rand -base64 32

# 3. Set up the database
npx prisma migrate dev     # creates the tables
npm run db:seed            # creates Alice, Bob, Carol + demo docs

# 4. Run
npm run dev                # http://localhost:3000
```

No Postgres to hand? `npx prisma dev` starts one locally, prints a `DATABASE_URL`,
and needs no Docker.

## Scripts

| Command              | What it does                                    |
|----------------------|-------------------------------------------------|
| `npm run dev`        | Dev server on :3000                             |
| `npm run build`      | `prisma migrate deploy` then `next build`       |
| `npm run test`       | Vitest suite (needs `.env`)                     |
| `npm run db:migrate` | `prisma migrate dev`                            |
| `npm run db:seed`    | Seed the three demo users and their documents   |
| `npm run db:studio`  | Prisma Studio                                   |

## Deployment

Deploys from `main`. `npm run build` runs `prisma migrate deploy` before
`next build`, so migrations apply as part of the Vercel build.

Set in Vercel → Settings → Environment Variables (never committed):

- `DATABASE_URL` — Neon connection string
- `SESSION_SECRET` — 32+ random characters

Production uses Neon rather than a local SQLite file because Vercel's serverless
filesystem doesn't persist between requests.

## Running Tests

```bash
npm run test
```

14 tests, focused on the part most likely to be silently broken: **access
control**. They exercise the real route handlers against a real database (only
the cookie jar is faked) and cover:

- Owner can read their own document
- A user it's shared with can read **and edit** it
- A signed-in stranger gets **403** on read, write, and delete
- An unauthenticated request gets **401**; a tampered cookie also gets 401
- A nonexistent document gets **404**
- A collaborator **cannot** delete or re-share a document onwards (owner-only)
- Saved content has `<script>` stripped

The tests create and destroy their own throwaway users per run, so they're safe to
run repeatedly and won't disturb the seeded demo data.

## Feature Support & Known Limitations

**File upload:** `.txt` and `.md` only, converted into a new editable document.
Enforced server-side, not just via the file picker. `.docx` is **not** supported —
see `ARCHITECTURE.md`.

**Rich text formatting:** bold, italic, underline, headings (H1–H3), bulleted and
numbered lists.

**Sharing:** single-tier — a share grants view **and** edit. No viewer-only role.
Only the owner can delete or manage sharing.

**Real-time collaboration:** not implemented. This is single-editor-at-a-time with
debounced autosave, not live multi-cursor co-editing. If two people edit the same
document at once, last write wins.

**Theme:** light only.

## Security Notes

- The session cookie is **signed (HMAC-SHA256), not encrypted** — the payload is a
  seeded user id the login screen hands out anyway. The signature is what prevents
  editing the cookie to impersonate someone; forged cookies are rejected with 401.
- **`src/proxy.ts` is not the security boundary.** It only checks that a session
  cookie is *present*, per Next's guidance that proxy runs on every prefetch and
  must not do authorization. Every page and route handler independently re-runs the
  real check via the DAL (`src/lib/dal.ts`).
- All document HTML is **sanitized server-side** on every write path to a fixed tag
  allowlist with no attributes — which drops `javascript:` URLs and `on*` handlers.
  This covers uploads too: Markdown permits raw inline HTML, so parsing alone would
  carry a `<script>` straight through.
- Stored HTML is never rendered with `dangerouslySetInnerHTML`; list previews are
  plain-text excerpts.

## Project Structure

```
prisma/
  schema.prisma            User, Document, DocumentShare
  seed.ts                  Alice / Bob / Carol + demo documents
  migrations/              single Postgres migration history

src/
  proxy.ts                 Next 16's middleware. Optimistic redirect ONLY.

  lib/
    dal.ts                 Data Access Layer — authorizeDocument() decides
                           owner / shared / forbidden. The security boundary.
    session.ts             HMAC sign + verify of the session cookie
    session-cookie.ts      cookie name shared with the Edge proxy (no crypto)
    db.ts                  Prisma client singleton (pg driver adapter)
    api.ts                 route-handler auth guard + error envelope
    content.ts             server-side HTML sanitization + text excerpts
    validation.ts          Zod schemas (empty-title rejection lives here)

  app/
    login/page.tsx         pick-a-user login
    documents/page.tsx     "My Docs" vs "Shared with me"
    documents/[id]/        editor page — re-runs authorization server-side
    actions/auth.ts        login / logout server actions
    forbidden.tsx          403 page
    not-found.tsx          404 page
    api/documents/         REST: list, create, get, rename, autosave, delete
    api/documents/[id]/shares/   share + revoke (owner only)
    api/documents/upload/  .txt / .md → new document

  components/
    document-editor.tsx    TipTap + toolbar + debounced autosave
    share-dialog.tsx       share / revoke UI
    create-document-button.tsx
    upload-document-button.tsx

tests/
  access-control.test.ts   the authorization matrix
```

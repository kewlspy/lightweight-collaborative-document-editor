# [Project Name] — Collaborative Document Editor

A lightweight, Google-Docs-inspired collaborative document editor: create, edit,
format, share, and upload content into documents. Built as a scoped 4–6 hour
take-home exercise — see `ARCHITECTURE.md` for what was prioritized and cut.

## Live Demo

- **Live URL:** [paste Vercel/Railway/etc. URL here]
- **Walkthrough video:** [paste Loom/YouTube link here] (also in `walkthrough.txt`)

## Test Accounts (seeded users)

No real auth — pick a user from a dropdown on the login screen to simulate
sessions and exercise the sharing flow.

| User        | Email (seed only)     | Notes                          |
|-------------|------------------------|---------------------------------|
| Alice       | alice@example.com     | Has 2 owned docs, 1 shared doc |
| Bob         | bob@example.com       | Has 1 owned doc, shared with Alice |
| Carol       | carol@example.com     | Empty account — good for testing "no docs" empty state |

To see the sharing flow end-to-end: log in as Alice, share a doc with Bob,
then switch to Bob and confirm it appears under "Shared with me."

## Tech Stack

- **Frontend/Backend:** Next.js 14 (App Router), React, TypeScript, Node runtime
- **Editor:** TipTap (ProseMirror-based)
- **Database:** Prisma ORM — SQLite locally, [Turso / Neon Postgres — fill in
  which one was used] in production
- **Auth:** Mocked — seeded users, signed session cookie, no OAuth
- **Styling:** Tailwind CSS
- **Testing:** [Vitest / Jest — fill in which]
- **Deployment:** Vercel
- **Source control:** GitHub — [repo URL]

## Local Setup

```bash
# 1. Clone and install
git clone <repo-url>
cd <repo-name>
npm install

# 2. Configure environment
cp .env.example .env
# Fill in DATABASE_URL and SESSION_SECRET (see .env.example for details)

# 3. Set up the database
npx prisma migrate dev
npx prisma db seed

# 4. Run the dev server
npm run dev
# App runs at http://localhost:3000
```

## Deployment

Deployed on Vercel from the `main` branch of the GitHub repo above.
Production uses [Turso / Neon Postgres] instead of local SQLite, since
Vercel's serverless filesystem doesn't persist a local SQLite file between
requests. Environment variables (`DATABASE_URL`, `SESSION_SECRET`) are set
in the Vercel project settings, not committed.

## Running Tests

```bash
npm run test
```

At minimum this covers: [describe what the automated test verifies —
e.g., "sharing access control: owner can access, unauthorized user is
rejected with 403, shared user can access read/write"].

## Feature Support & Known Limitations

**File upload:** supports `.txt` and `.md` files only, converted into a new
editable document on upload. `.docx` and other formats are not supported in
this scope — see `ARCHITECTURE.md` for why.

**Rich text formatting supported:** bold, italic, underline, headings (H1–H3),
bulleted and numbered lists.

**Sharing:** single-tier access (view + edit) — no granular roles
(viewer-only vs. editor) in this scope.

**Real-time collaboration:** not implemented — this is single-editor-at-a-time
with save/reload, not live multi-cursor editing. See `ARCHITECTURE.md`.

## What's Working / What's Incomplete

**Working end-to-end:**
- [ ] Create, rename, edit, and reopen documents with formatting preserved
- [ ] Rich text formatting (bold/italic/underline/headings/lists)
- [ ] File upload (.txt/.md) → new document
- [ ] Sharing a document with another seeded user
- [ ] Owned vs. shared document distinction in the UI
- [ ] Access control (unauthorized users cannot open a doc)

**Incomplete / deliberately out of scope:**
- [List anything partial, e.g., "docx upload," "granular share permissions"]

**With another 2–4 hours, next priorities would be:**
- [e.g., "real .docx parsing via mammoth.js", "viewer vs. editor share roles",
  "version history"]

## Project Structure

```
[fill in once the repo exists — top-level folders and what they contain]
```

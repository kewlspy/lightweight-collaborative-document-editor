# Submission Checklist

## Included in this folder

- [x] `/src` — full source code (Next.js App Router, API routes, DAL, components)
- [x] `README.md` — local setup/run instructions, seeded test accounts
- [x] `ARCHITECTURE.md` — architecture note: priorities, tradeoffs, what's cut
- [x] `AI_WORKFLOW.md` — AI usage note
- [x] `SUBMISSION.md` — this file
- [x] `walkthrough.txt` — walkthrough video URL
- [x] `/prisma` — schema, migration, and seed script
- [x] Test suite (`/tests`) — **14 tests passing**, focused on access control
- [ ] Screenshots or demo GIF — not included; the walkthrough video covers the flow

## Live Links

- **Live deployment:** _pending — see Status Summary below_
- **Walkthrough video:** _to be added (placeholder in `walkthrough.txt`)_
- **Repo:** https://github.com/kewlspy/lightweight-collaborative-document-editor

## Test / Seeded Accounts

No passwords — pick a user from the login screen.

| User  | Email             | How to log in          | What to check                                             |
|-------|-------------------|------------------------|-----------------------------------------------------------|
| Alice | alice@example.com | Select from login list | Owns 2 docs; sees Bob's roadmap under **Shared with me**  |
| Bob   | bob@example.com   | Select from login list | Owns 1 doc, already shared with Alice                     |
| Carol | carol@example.com | Select from login list | Empty state — no docs; also the "no access" fixture       |

**Sharing, end to end:** log in as Bob → open "Bob's Shared Roadmap" → **Share** → add
Carol. In a second browser profile, log in as Carol — it appears under "Shared with me"
with a `Shared` badge.

**Access control:** as Carol, paste the URL of an Alice-owned document that isn't shared
with her (`/documents/<id>`). You get a real 403 page, not a redirect. Hitting
`/api/documents/<id>` directly with Carol's cookie returns 403 as well — the link being
hidden in the UI is not what's protecting it.

## Status Summary

**Fully working (verified against the production Neon database, not a local mock):**

- Pick-a-user login; HMAC-signed, http-only session cookie; tampered cookies rejected (401)
- Document CRUD: create, rename, list, delete
- List split into **My Docs** and **Shared with me**, with a `Shared` badge and owner name
- TipTap editor: bold, italic, underline, H1–H3, bulleted + numbered lists
- Debounced autosave (800ms) with `Saving… / Saved / Not saved` status and a Retry action
- Reopening a document preserves formatting exactly
- Sharing: owner picks another seeded user; recipient sees it under "Shared with me"
- File upload: `.txt` / `.md` → new editable document
- Validation: empty/whitespace titles rejected client- and server-side (400)
- **Server-side access control**: a non-owner/non-shared user gets **403** hitting the API
  directly by document ID
- Owner-only operations: only the owner can delete or manage sharing — a collaborator can
  edit but cannot delete or re-share onwards
- Server-side HTML sanitization on every write path, including uploads

**Partial / incomplete:**

- **Deployment to Vercel is not done.** The build is deploy-ready (`npm run build` runs
  `prisma migrate deploy` before `next build`, and the app already runs against the
  production Neon database), but the Vercel project has not been created, so there is no
  verified live URL. This is the one outstanding item from the brief.
- No screenshots folder; the walkthrough video covers the flow instead.

**Deliberately out of scope (reasoning in ARCHITECTURE.md):**

- Real-time multi-user collaboration — no live cursors or co-editing
- Granular share permissions — a share grants view **and** edit; no viewer-only tier
- `.docx` upload — `.txt` and `.md` only, enforced server-side
- Document version history
- Dark mode

**Would build next with 2–4 more hours (matching ARCHITECTURE.md):**

1. Finish the Vercel deploy and verify the live URL in a fresh incognito session
2. Viewer vs. editor permission tiers on shares
3. Real `.docx` import via mammoth.js
4. Document version history

## Notes for Reviewers

- **Database:** local dev and production both use Postgres (Neon). The brief suggested
  SQLite locally, but Prisma migrations are dialect-specific and `prisma migrate deploy`
  is not supported against Turso, so one Postgres provider is used for both — a single
  migration history that actually deploys. Full reasoning in ARCHITECTURE.md.
- **Next.js version:** built on Next.js 16, not 14. Next 16 renames `middleware.ts` to
  `proxy.ts`, which is why there is no middleware file.
- **The proxy is not the security boundary.** `src/proxy.ts` only checks that a session
  cookie is present, per Next's own guidance that proxy runs on every prefetch and must
  not perform authorization. Every page and route handler re-runs the real check in the
  DAL (`src/lib/dal.ts`). The test suite pins this.
- **Running the tests** needs a `.env` with `DATABASE_URL` and `SESSION_SECRET`. They run
  against a real database, creating and destroying their own throwaway users, so they're
  safe to run repeatedly and won't disturb the seeded demo data.

# Architecture Note

## Summary

A single-editor collaborative document app: seeded users sign in, write rich text
that autosaves, and share documents with each other. The slice built well is **the
authorization boundary and the editing loop** — the two things a reviewer actually
pokes at — rather than a broad, shallow pass over every listed feature.

## What I Prioritized, and Why

I treated this as: *pick the things that are easy to fake and easy to get subtly
wrong, and make those provably correct.*

1. **Access control on sharing.** "Sharing" demos identically whether or not the
   server enforces anything — the failure mode is invisible until someone pastes a
   URL. So there's exactly one function (`authorizeDocument` in `src/lib/dal.ts`)
   that decides owner / shared / forbidden, every page and route handler calls it,
   and the test suite pins the whole matrix. This got more time than a prettier
   share UI would have.

2. **The editing experience.** It's what a reviewer interacts with longest, so TipTap
   with debounced autosave and reliable reopen-preserves-formatting got real
   attention — including the parts that only surface under stress, like save
   ordering and save failures.

3. **A migration path that actually deploys.** A build that works locally and dies on
   deploy is worth nothing. `npm run build` runs `prisma migrate deploy` first, and
   the app has run against the production Neon database from the start — not a local
   mock swapped out at the last minute.

4. **Not lying in the docs.** Where something isn't done — the Vercel deploy — it's
   marked not done.

## Data Model

```
User
 - id, name, email (unique), createdAt

Document
 - id, title, content (sanitized HTML string), ownerId -> User
 - createdAt, updatedAt

DocumentShare
 - id, documentId -> Document, sharedWithUserId -> User
 - permission (enum), createdAt
 - UNIQUE (documentId, sharedWithUserId)
```

`DocumentShare` is a join table, not a boolean on `Document`, so a document can be
shared with many users. The composite unique makes re-sharing idempotent rather than
a 500 on a constraint violation. Both foreign keys cascade on delete, so removing a
user or document doesn't strand share rows.

Content is stored as **HTML**, not ProseMirror JSON. HTML is what the upload path
naturally produces (Markdown → HTML), it round-trips through TipTap losslessly for
the formatting set we support, and it's directly greppable in tests. The cost is that
it must be sanitized on the way in — which it is, on every write path.

`Permission` is an enum with a **single member, `EDIT`**. That looks odd until you
notice it's the point: the schema states exactly what's enforced, with no dead branch
implying a `VIEW` tier that nothing honours. Adding `VIEW` is the first follow-up.

## Key Implementation Decisions

- **Auth:** mocked via seeded users + an HMAC-SHA256 signed, http-only cookie. Real
  OAuth costs real time and reveals nothing about document/sharing logic, which is
  what's being evaluated. The cookie is *signed, not encrypted* — the payload is a
  user id the login screen hands out anyway; the signature is what stops someone
  editing it to become another user.

- **The proxy is not the security boundary.** Next 16 renamed `middleware.ts` to
  `proxy.ts`, and its docs are explicit that proxy runs on every request including
  prefetches and "should not be used as a full session management or authorization
  solution." So `src/proxy.ts` only checks a cookie is *present* — a forged cookie
  gets past it, by design — and every page and route handler re-runs the real check
  server-side. This also sidesteps a real constraint: proxy runs on the Edge runtime,
  which has no `node:crypto`, so the cookie name lives in its own module to keep the
  crypto out of the Edge bundle.

- **403 vs 404.** The DAL distinguishes "doesn't exist" (404) from "exists, not
  yours" (403). The stricter choice is 404 for both, so an attacker can't confirm an
  id exists — but the brief explicitly requires a 403, and the leak is narrow since
  ids are cuids and can't be enumerated. Deliberate, not accidental.

- **Persistence:** Postgres (Neon) both locally and in production. The brief suggested
  SQLite locally, but Prisma migrations are dialect-specific: a SQLite dev database
  plus a Postgres production database means two divergent migration histories, which
  is precisely how deploys break. Turso keeps the SQLite dialect, but **`prisma
  migrate deploy` doesn't work against it** — libSQL talks over HTTP, which Prisma's
  migration engine can't drive; the documented workaround is generating SQL with
  `migrate diff` and applying it via the Turso CLI. Given the brief required
  `migrate deploy` to run cleanly, one Postgres provider for both environments was
  the only option that satisfies it. Tradeoff: local dev needs a connection string
  rather than a zero-config file (`npx prisma dev` mitigates this).

- **Next.js 16, not 14.** 14.2.35 is the newest 14.x and still shows four `npm audit`
  highs that cannot be fixed without leaving the 14 line. The middleware auth-bypass
  CVE (CVE-2025-29927) *is* patched there, and the rest don't apply to this app's
  surface — but on a security-flavoured exercise, a clean audit is worth more than
  matching a version number. TipTap 3 supports React 19, so nothing was lost.

- **Editor library:** TipTap over a hand-rolled contenteditable — robust formatting
  commands and clean HTML output for free. Two version-specific gotchas worth noting:
  v3 stops re-rendering on every transaction (so toolbar active states need
  `useEditorState`), and `immediatelyRender: false` is required under SSR or you get
  hydration mismatches.

- **Autosave:** debounced 800ms after typing stops, not `setInterval` polling. Saves
  are sequence-guarded so a slow earlier response can't overwrite the status of a
  newer edit, and failures surface an explicit "Not saved" state with a Retry action
  rather than failing silently — a silent autosave failure is the worst possible bug
  in a document editor.

- **Sanitization:** server-side, on every write path, to a fixed tag allowlist with
  **no attributes at all** (which removes `href`/`src`/`style`/`on*` — i.e.
  `javascript:` URLs and inline handlers). This matters most for uploads: Markdown
  permits raw inline HTML, so `marked` alone would carry a `<script>` straight
  through into the database.

- **File upload scope:** `.txt`/`.md` only, enforced server-side rather than trusting
  the file picker's `accept`. Full `.docx` parsing (styles, images, tables) is a
  meaningfully bigger scope for marginal signal in this timebox.

## What I Deliberately Cut

- **Real-time multi-user collaboration** (cursors, live co-editing). This is the big
  one. It's a genuinely hard problem — CRDTs or OT plus a websocket layer — and out of
  proportion for a 4–6 hour exercise. What exists instead is reliable single-editor
  save/reload; concurrent edits are last-write-wins.
- **Granular share permissions.** One tier: a share grants view + edit. Kept simple to
  keep the access-control logic provably correct rather than provably complete.
  Owner-only actions (delete, manage sharing) *are* enforced and tested.
- **`.docx` import**, document version history, comments.
- **Dark mode.** The scaffold's `prefers-color-scheme` block was removed rather than
  left half-wired, which would have produced dark chrome around a white page.
- **The Vercel deploy itself** — not a scope decision, just unfinished. See
  `SUBMISSION.md`.

## What I'd Build Next (2–4 more hours)

1. **Finish the deploy** and verify the live URL in a fresh incognito session.
2. **Viewer vs. editor tiers** on shares — the `Permission` enum and the DAL's role
   return value are already the seam for it; it needs a `need: 'read' | 'write'`
   argument to `authorizeDocument` and a permission selector in the share dialog.
3. **Real `.docx` import** via mammoth.js, mapping its HTML through the existing
   sanitizer.
4. **Version history** — snapshot on autosave, restore from a sidebar.
5. **Presence** ("Bob is viewing this doc") as a cheap step toward collaboration
   without committing to CRDTs.

## Testing

The suite is deliberately narrow and aimed at **access control**, because that's the
part most likely to be silently broken and hardest to catch by clicking through the
UI — a hidden link looks identical to an enforced one until someone pastes a URL.

It tests the **real route handlers against a real database**, faking only the cookie
jar. Mocking Prisma would mostly prove the mock was configured correctly; the bug
worth catching lives in the interaction between the query, the session, and the HTTP
status mapping.

Covered: owner reads; shared user reads and edits; stranger gets 403 on
read/write/delete; unauthenticated and tampered cookies get 401; missing document
gets 404; collaborator cannot delete or re-share onwards; and a stranger who is
*then* shared the document can read it — which proves the earlier 403 was really about
the share and not some unrelated failure.

One notable wrinkle: React's `cache()` is stubbed in the suite. It memoizes per render
pass, and outside a render there's no pass to scope to — so it would pin the first
test's session and silently run every subsequent test as the same user, making the
authorization tests pass for the wrong reason.

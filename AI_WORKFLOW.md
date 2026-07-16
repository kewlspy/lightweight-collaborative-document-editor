# AI Workflow Note

## Tools Used

- **Claude Code (Opus 4.8)** — the whole build: scaffolding, Prisma schema and seed,
  auth, API routes, the TipTap editor, sanitization, and the test suite. Used
  agentically: it ran the commands, read the errors, and iterated.
- No other AI tools. No Copilot, no v0.

## Where AI Materially Sped Things Up

- **Scaffolding and boilerplate.** Project setup, Prisma schema, CRUD route handlers,
  and the Tailwind-ish UI shell — probably 45–60 minutes of typing collapsed into a
  few minutes.
- **Editor integration.** TipTap's v3 API surface isn't something worth memorising.
  Getting a working toolbar (bold/italic/underline/H1–H3/lists) plus autosave in one
  pass beat reading docs from scratch.
- **Checking its own assumptions against reality.** The most valuable use wasn't
  generation — it was verification. See below.
- **Documentation drafting.** First drafts of this file, the README, and the
  architecture note.

## What I Changed or Rejected

These are actual decisions from this build, in the order they came up.

- **Rejected: the stack as originally specified — SQLite locally + Turso in prod.**
  The first instinct was to just do it. Checking current docs first showed
  `prisma migrate deploy` **is not supported against Turso** (libSQL is HTTP-only;
  Prisma's migration engine can't drive it — "coming soon" since April 2025, still
  absent at Prisma 7.8). Since the brief explicitly required `migrate deploy` to run
  cleanly at deploy time, the specified stack couldn't satisfy the specified
  requirement. Compounding it: Prisma migrations are dialect-specific, so
  "SQLite locally, Postgres in prod" silently means two divergent migration
  histories. Switched to Postgres in both, deliberately, with the reasoning written
  down. **This is the decision most likely to have quietly broken the deploy.**

- **Rejected: Next.js 14 as specified.** 14.2.35 carries four unfixable-in-14 `npm
  audit` highs. Verified TipTap 3 supports React 19 before proposing the move, so the
  swap cost nothing. Moved to Next 16.

- **Changed: middleware-based route protection.** The brief said "middleware to
  protect authenticated routes," and the obvious AI-shaped output is a `middleware.ts`
  that checks auth and calls it done. Two problems, both found by reading the Next 16
  docs bundled in `node_modules` rather than trusting training data: (1) Next 16
  renamed `middleware.ts` to **`proxy.ts`**, so the file would have been silently
  ignored — which is exactly what happened on the first attempt, and the tell was
  `/` redirecting to `/documents` instead of `/login`; (2) Next's own docs say proxy
  "should not be used as a full session management or authorization solution." So the
  proxy became an optimistic redirect only, and real authorization moved into a DAL
  that every route re-checks. **The brief's instruction, implemented literally, would
  have produced auth theatre.**

- **Changed: the DAL's 403 vs 404 behaviour.** The first version collapsed
  "not found" and "no access" into a single null — defensible security practice
  (don't confirm ids exist), but it contradicted the brief's explicit 403
  requirement. Rewrote it as a discriminated union so routes return a real 403, and
  documented why the leak is acceptable here (cuids can't be enumerated).

- **Rejected: relying on TipTap to sanitize.** ProseMirror's schema drops unknown
  tags on render, which makes client-side XSS *look* handled. But the upload path
  writes to the database without passing through the editor, and Markdown permits raw
  inline HTML — so `marked` alone would store a live `<script>`. Added server-side
  sanitization to a fixed allowlist with **no attributes** on every write path, and a
  test that pins it.

- **Changed: autosave save-ordering.** The straightforward implementation fires a
  PATCH per debounce and sets "Saved" on response. Under a slow network an earlier
  response can land after a newer one and mark stale state as saved. Added a
  sequence guard so superseded responses are ignored.

- **Fixed: a test that would have passed for the wrong reason.** The access-control
  tests initially ran green — but React's `cache()` memoizes per render pass, and
  outside a render there's no pass to scope to, so the first test's session was
  pinned for the whole file and *every* test was silently running as the same user.
  A test suite that passes for the wrong reason is worse than no suite. Stubbed
  `cache()` in the setup.

- **Deleted: the model's own scaffolding noise.** `create-next-app` generated a
  README and dark-mode CSS that didn't match the app; the `prefers-color-scheme`
  block was removed rather than left half-wired, and the README replaced.

## How I Verified Correctness, UX, and Reliability

- **Correctness:** 14 automated tests against the **real database** and the **real
  route handlers**, faking only the cookie jar — mocking Prisma would mostly prove
  the mock was configured right. Separately, before the suite existed, a throwaway
  script drove the running dev server with genuinely-signed cookies and asserted 22
  behaviours end-to-end (401 unauthenticated, 401 forged cookie, 200 owner, 200
  shared, **403 stranger on GET/PATCH/DELETE**, 403 collaborator delete/re-share,
  400 empty title, 404 missing, script tags stripped, 403 on the HTML page too).
- **The specific thing the brief asked about** — a user who is neither owner nor
  shared-with hitting the API directly by document ID — was checked with a real HTTP
  request carrying a real signed cookie, not by observing that the UI hides the link.
- **UX:** the app was run and driven for real; the documents list, "Shared with me"
  split, badges, and seeded content were verified server-side rendered rather than
  assumed.
- **Reliability:** every step was run against the production Neon database from the
  start, so "works locally, dies in prod" had nowhere to hide. Migrations and seed
  were applied to the real database and the resulting rows read back.
- **Honest gap:** the Vercel deployment was **not** completed, so the live URL is
  unverified and is reported as such rather than claimed. The editor's rich-text
  behaviour was verified through the API and SSR output; the client-side typing
  experience was exercised manually in the browser, not by an automated browser test.

## Overall Take

AI was fastest on well-trodden ground — CRUD scaffolding, editor wiring, Tailwind
markup — and most valuable in an unglamorous way: checking its own defaults against
the actual installed versions instead of its training data. Every genuinely important
decision here went *against* the first plausible answer — the specified database
stack couldn't meet the specified requirement, the specified Next version was stale,
and the specified middleware approach would have produced security theatre. The
failure mode to guard against isn't AI writing broken code; it's AI writing
confident, plausible code that demos perfectly and is wrong underneath — which is
exactly what the access-control tests, and the one that was passing for the wrong
reason, exist to catch.

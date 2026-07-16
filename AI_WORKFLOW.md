# AI Workflow Note

## Tools Used

- [e.g., Claude Code — for scaffolding the Next.js app, Prisma schema, and
  API routes]
- [e.g., Claude.ai (chat) — for planning scope and drafting these docs]
- [Anything else: Copilot, ChatGPT, v0, etc.]

## Where AI Materially Sped Things Up

- **Scaffolding:** [e.g., "Generating the initial Next.js + Prisma project
  structure and CRUD API routes saved probably 45–60 minutes of boilerplate."]
- **Editor integration:** [e.g., "TipTap's API surface is not something I had
  memorized; AI got me to a working toolbar (bold/italic/underline/headings/
  lists) in one pass instead of reading docs from scratch."]
- **Test scaffolding:** [e.g., "AI wrote the initial test file structure and
  mocking setup for the access-control test; I rewrote the actual assertions."]
- **Documentation drafting:** [e.g., "First drafts of this file, the README,
  and the architecture note."]

## What I Changed or Rejected

Be specific — this is the part reviewers actually care about.

- **[Example] Rejected:** AI's first pass at the sharing model stored
  permissions as a boolean `isShared` flag on the Document itself rather than
  a proper join table. That would only support sharing with one user at a
  time, which fails the "share with another user" requirement in a way that's
  easy to miss in a quick demo. I replaced it with a `DocumentShare` join
  table.
- **[Example] Changed:** AI-generated autosave used a `setInterval` polling
  approach. I changed it to a debounced save-on-change, which is more correct
  and avoids overwriting newer edits with stale state on save collision.
- **[Example] Rejected:** AI suggested storing document content as raw HTML
  strings directly in query params for a "quick share link" feature. Cut
  entirely — XSS risk and out of scope for the exercise.
- [Add real examples once the build happens — this section should reflect
  actual decisions made, not hypothetical ones.]

## How I Verified Correctness, UX, and Reliability

- **Correctness:** [e.g., "Ran the access-control test suite; also manually
  tested the specific case of a non-owner, non-shared user hitting a
  document's API route directly by ID to confirm the 403 actually fires,
  not just the UI hiding the link."]
- **UX:** [e.g., "Manually walked through create → edit → format → reload →
  confirm formatting persisted, in a fresh incognito session against the
  deployed build, not just localhost."]
- **Reliability:** [e.g., "Tested the deployed app with two seeded users in
  two separate browser sessions simultaneously to confirm sharing worked
  against the production database, not just an in-memory dev state."]

## Overall Take

[1–3 sentences on how you used AI in this exercise — e.g., "AI was most
useful for velocity on well-trodden ground (CRUD scaffolding, editor
wiring) and least useful (or actively wrong) on the parts requiring
product judgment about scope and correctness, like the sharing data
model — those needed direct review and, in one case, a rewrite."]

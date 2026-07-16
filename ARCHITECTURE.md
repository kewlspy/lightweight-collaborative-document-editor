# Architecture Note

## Summary

[1–2 sentences: what this app is and the core slice you chose to build well,
rather than covering everything shallowly.]

## What I Prioritized, and Why

I treated this as: *pick 3–4 things reviewers will actually poke at, and make
those solid, rather than spreading effort thin across every listed feature.*

1. **[e.g., Editing experience]** — this is the part a reviewer interacts with
   longest, so [TipTap / your editor choice] with autosave and reliable
   reopen-preserves-formatting got the most attention.
2. **[e.g., Access control on sharing]** — "sharing" is easy to fake and easy
   to get subtly wrong (e.g., letting anyone view any doc via URL guessing).
   I prioritized a real server-side check over a prettier share UI.
3. **[e.g., Deploy + seeded accounts that actually work]** — a live link that
   breaks on first click is worse than no link. I spent time confirming the
   deployed build works in a fresh incognito session before polishing
   anything else.
4. **[Add/replace as appropriate]**

## Data Model

[Brief description or a small diagram/table of the schema: User, Document,
DocumentShare, and how they relate. Note any denormalization or shortcuts
taken for time.]

```
User
 - id, name, email

Document
 - id, title, content (JSON/HTML), owner_id, created_at, updated_at

DocumentShare
 - id, document_id, shared_with_user_id, permission (e.g., "edit")
```

## Key Implementation Decisions

- **Auth:** mocked via seeded users + session cookie, not real OAuth/passwords.
  Rationale: real auth adds real time cost with no signal about document/
  sharing logic quality, which is what's being evaluated here.
- **Persistence:** [SQLite locally / Postgres or Turso in prod] — chosen for
  [zero-setup local dev / easy free-tier deploy]. Tradeoff: [note anything
  lost, e.g. no realtime subscriptions].
- **Editor library:** [TipTap] chosen over building a custom contenteditable
  wrapper — gets robust formatting commands and clean HTML/JSON output for
  free, at the cost of a slightly heavier bundle.
- **File upload scope:** limited to `.txt`/`.md` → converted to plain
  paragraphs/headings on import. Full `.docx` parsing (styles, embedded
  images, tables) was cut — it's a meaningfully bigger scope for marginal
  signal in a 4–6 hour exercise.
- **Sharing model:** single permission level (can view + edit), not
  viewer/editor/commenter tiers. Kept simple to keep the access-control logic
  provably correct rather than provably complete.

## What I Deliberately Cut

- Real-time multi-user collaboration (cursors, live co-editing) — this is a
  genuinely hard problem (CRDTs/OT) and out of proportion for this timebox.
  What's implemented instead: reliable single-editor save/reload.
- [Granular sharing permissions / version history / comments — whatever you
  cut]
- [Anything else]

## What I'd Build Next (2–4 more hours)

1. [e.g., Real .docx import via mammoth.js]
2. [e.g., Viewer vs. editor permission tiers on shares]
3. [e.g., Document version history / undo snapshots]
4. [e.g., Basic real-time presence indicator — "Bob is viewing this doc"]

## Testing

[What the automated test(s) cover and why that specific thing was chosen —
e.g., "access control on sharing, because that's the part most likely to be
silently broken and hardest to catch by manually clicking through the UI."]

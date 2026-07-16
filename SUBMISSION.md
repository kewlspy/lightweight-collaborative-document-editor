# Submission Checklist

## Included in this folder

- [ ] `/src` (or equivalent) — full source code
- [ ] `README.md` — local setup/run instructions, seeded test accounts
- [ ] `ARCHITECTURE.md` — architecture note: priorities, tradeoffs, what's cut
- [ ] `AI_WORKFLOW.md` — AI usage note
- [ ] `SUBMISSION.md` — this file
- [ ] `walkthrough.txt` — walkthrough video URL (Loom/YouTube, unlisted OK)
- [ ] Screenshots or demo GIF (`/screenshots`) — [include if setup needs extra steps]
- [ ] Test suite (`/tests` or co-located `*.test.ts`) — passing

## Live Links

- **Live deployment:** [URL]
- **Walkthrough video:** [URL]
- **Repo (if separately hosted, e.g. GitHub):** [URL]

## Test / Seeded Accounts

[Same table as in README — repeated here so reviewers don't have to dig.]

| User  | How to log in       | What to check                      |
|-------|----------------------|--------------------------------------|
| Alice | Select from login dropdown | Owns docs, has shared one with Bob |
| Bob   | Select from login dropdown | Sees Alice's shared doc under "Shared with me" |
| Carol | Select from login dropdown | Empty state — no docs |

## Status Summary

**Fully working:**
- [List]

**Partial / incomplete:**
- [List what's partial and what specifically doesn't work]

**Would build next with 2–4 more hours:**
- [List, matching ARCHITECTURE.md]

## Notes for Reviewers

[Anything a reviewer should know before testing — e.g., "cold start on the
free-tier deploy can take ~5–10 seconds on first load," or "database resets
periodically on the free tier, so seeded data may need re-seeding if it's
been a while since last deploy."]

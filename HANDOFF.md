# Handoff — where the work stands

Update this file at the end of every task (the `qa-ship` skill does it). Keep it under ~40 lines: state, next, open risks.

Updated: 2026-12-08, with the token-saving setup (PR «Token qənaəti»).

## State

- `main` has everything; no branch or PR is open. Artifact version 26 (live id `1794116066-dd81`), its page is kept locally as
  `dist/qa-kitab.published.html` for the next diff. Pages is built from `docs/` on `main`.
- Last features: #35 step-by-step diagrams (21 diagrams, t39), #36 highlights (four colours, `#isareler`, t40, export/import now
  also carries `en` and `bh`). Then this setup: short CLAUDE.md, `notes/`, `build/run_checks.py`, `build/artifact_diff.py`,
  `.claude/skills/qa-ship`, `.ignore`, Serena (`.serena/project.yml` + local junction `code` → `build`), PROMPTS.md for the user.

## Next (the user picks; offer a numbered list and wait for an explicit choice)

- Planned by the user: a UI/UX redesign of the whole site. Start from notes/ui-ux.md (tokens, hooks the tests rely on, playbook).
- Open ideas: progress rings and transitions, badges, an end-to-end project, a sprint simulator (could reuse bug hunt builds 2.1–2.4).

## Not verified / known leftovers

- Never tried on a real phone or inside claude.ai: highlights (the bar beside the phone's own selection menu, the iOS keyboard on
  «Qeyd»), the diagram player's moving dot on iOS Safari, and most features since #17.
- Serena's Python language server was added on 2026-12-08 and starts with the next session: check `find_symbol` on
  `code/diagrams.py` once.
- Playwright engine: `beforeEach` inside `test.describe` still applies to the whole file.

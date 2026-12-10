# Handoff — where the work stands

Update this file at the end of every task (the `qa-ship` skill does it). Keep it under ~40 lines: state, next, open risks.

Updated: 2026-12-10, with the lesson screens (PR «Dərs rejimi: dərs ekranı, fəsil yolu, XP və seriya»).

## State

- Lesson mode works for every chapter that has a file in `build/lessons/`: "Kitab | Dərs" switch on the chapter screen, chapter
  path, player, XP, streak, progress page, export/import (notes/lessons.md, `lm*`, t41). Chapter 8 is in `main`.
- Artifact version 28. Reader (Kitab) stays the default view.
- Decided by the user 2026-12-10: lesson mode for the whole book + a redesign of the whole site in its look, no card-list reviews
  (an Opus reviewer checks each part before its PR).

## In progress (parallel)

- Lesson texts of the other chapters: all written, each part on its own branch in `.claude/worktrees/ders-*`, waiting for its
  reviewer and merge (no artifact republish, no HANDOFF edit there). Merge them one by one; then one sweep of every lesson for
  overflow (t41 covers chapter 8) and one artifact republish.

## Next

- The site redesign, area by area (notes/ui-ux.md playbook), to the lesson tokens `--lm-*` and Nunito; book text keeps Literata.

## Not verified / known leftovers

- Never tried on a real phone or inside claude.ai: lesson mode, highlights (the bar beside the phone's own selection menu, the iOS
  keyboard on «Qeyd»), the diagram player's moving dot on iOS Safari, and most features since #17.
- Serena's Python language server: check `find_symbol` on `code/diagrams.py` once.
- Playwright engine: `beforeEach` inside `test.describe` still applies to the whole file.

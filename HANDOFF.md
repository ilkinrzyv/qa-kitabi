# Handoff — where the work stands

Update this file at the end of every task (the `qa-ship` skill does it). Keep it under ~40 lines: state, next, open risks.

Updated: 2026-12-10, with the lesson screens (PR «Dərs rejimi: dərs ekranı, fəsil yolu, XP və seriya»).

## State

- Lesson mode works for every chapter that has a file in `build/lessons/`: "Kitab | Dərs" switch on the chapter screen, chapter
  path, player, XP, streak, progress page, export/import (notes/lessons.md, `lm*`, t41). Lessons of chapters 1–9 are in `main`
  (79 lessons, 518 cards). Reader (Kitab) stays the default view. Artifact version 28.
- Decided by the user 2026-12-10: lesson mode for the whole book + a redesign of the whole site in its look, no card-list reviews
  (one Opus reviewer per part before its PR), and not more than two lesson sessions at a time (six at once hit the usage limit).

## Next (the user resumes this after a usage reset)

1. Lessons of chapters 10–21: written but **uncommitted** in `.claude/worktrees/` `ders-4-7-hisse-2ca6b3` (10–12, 21),
   `ders-5-hisse-2b151b` (13–17), `ders-6-hisse-c8c98b` (18–20). Each needs: commit, build, one Opus review, PR, merge (no artifact
   republish, no HANDOFF edit there). After the merges: `cd build && node t41.js all` (plays every lesson), one artifact republish.
2. The site redesign, area by area (notes/ui-ux.md playbook), to the lesson tokens `--lm-*` and Nunito; book text keeps Literata.

## Not verified / known leftovers

- Found while writing lessons, not fixed: typos in `book/book.md` ("konteksdən" 67, 718; "düən" 132; "sınacağ" 139; "ünsüiyyəti" 370;
  "Dəmək olar" 1175, 2254), `build/deep/c02.txt` 13, `build/deep/c07.txt` 167; the pairwise example in chapter 9's "səhvlər"; `@yadda` or
  worked examples that answer a written task (c3x2, c4x2, 6.2, 7.7, 7.10, 9.1).
- Card types the lessons would like: an existing diagram on a card, grouping, typing a number, filling a table.
- Never tried on a real phone or inside claude.ai: lesson mode, highlights (the bar beside the phone's own selection menu, the iOS
  keyboard on «Qeyd»), the diagram player's moving dot on iOS Safari, and most features since #17.
- Serena's Python language server: check `find_symbol` on `code/diagrams.py` once.
- Playwright engine: `beforeEach` inside `test.describe` still applies to the whole file.

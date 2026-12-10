# Handoff — where the work stands

Update this file at the end of every task (the `qa-ship` skill does it). Keep it under ~40 lines: state, next, open risks.

Updated: 2026-12-10, with the lesson format (PR «Dərs rejimi: format və 8-ci fəslin dərsləri»).

## State

- `main` has the lesson format: `build/lessons/cNN.txt`, read and checked by `parse_book.py` (6b) into `BOOK.lessons`; chapter 8
  has 7 lessons, 45 cards. No screen shows them yet. Artifact version 27 (only the c3s7 step wording changed for readers).
- Decided 2026-12-10 (notes/lessons.md): lesson mode for the whole book + a redesign of the whole site in its look. The user does
  not review card lists; an Opus reviewer checks each part before its PR.

## In progress (parallel)

- Lesson texts for the other chapters: one session per part, each on its own branch, merged one by one into `main` (no artifact
  republish and no HANDOFF edit there; the screens' PR republishes once).
- Lesson screens (main session): player and exercise types → chapter path → progress/XP/streak/export, then the site redesign
  area by area (notes/ui-ux.md playbook). Plan: notes/lessons.md.

## Not verified / known leftovers

- Never tried on a real phone or inside claude.ai: highlights (the bar beside the phone's own selection menu, the iOS keyboard on
  «Qeyd»), the diagram player's moving dot on iOS Safari, and most features since #17.
- Serena's Python language server: check `find_symbol` on `code/diagrams.py` once.
- Playwright engine: `beforeEach` inside `test.describe` still applies to the whole file.

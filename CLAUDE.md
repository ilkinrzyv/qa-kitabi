# QA Kitabı — notes for Claude

Interactive Azerbaijani textbook on software QA for a beginner (no programming background). One source, two outputs:

- `docs/` — offline PWA on GitHub Pages (branch `main`, folder `/docs`): https://ilkinrzyv.github.io/qa-kitabi/
- `dist/qa-kitab.html` — one-file page published as the claude.ai artifact https://claude.ai/artifact/ARfQ7Q2V6TsZ3nBnJdQzLq
  (slug `4c53c326-9682-4fd5-93b4-513b9ee7843a`, runtime contract 0.2.90: `window.claude.use('db' | 'user' | 'sample')`). Not committed.

## Work cheaply, keep the quality

- HANDOFF.md (imported at the end) says where the work stands. For a task, read only the note of the area you touch (map below).
- `build/app.js` is ~7100 lines in one IIFE and `build/app.css` ~1600: never read them whole. Find the function
  (Grep `function name(` or Serena `find_symbol` on `code/app.js`, see notes/tooling.md) and read only its lines.
- `docs/` and `dist/` are generated copies and `libs/`, `fonts/` vendored: `.ignore` hides them from Grep/Glob. Don't read them.
- Build and test with one command, which prints a short summary (full logs in `build/shots/logs/`):
  `python build/run_checks.py` (build only) · `python build/run_checks.py t39 t40` · `--app` · `--pwa` · `--all` (~15 min: run it
  in the background once before the PR). Run the tests of the area you touched while working.
- Batch independent tool calls. Look at a screenshot only when the change is visual. Run long things in the background.
- Ship with the `qa-ship` skill: checks, branch, Azerbaijani PR, merge without asking, artifact republish, HANDOFF update.
- One task per session. At the end update HANDOFF.md; knowledge a later session needs goes into the area's note, not here.

## Map — read the note before you change an area

| Area | Code / data | Note | Tests |
| --- | --- | --- | --- |
| Book text, ids, glossary, quizzes, answer key, depth layers, CTFL map, good/bad cards, sorting, interactive diagrams | `book/book.md`, `build/parse_book.py`, `build/*.json`, `build/deep/`, `build/answers/` | notes/content.md | t6 t13–t16 t24 t30 t34 |
| Lesson mode (Dərs rejimi): lesson files, lesson screen, chapter path, XP | `build/lessons/`, `lm*` | notes/lessons.md | build |
| Diagrams, step-by-step player, summary sheets | `build/diagrams.py`, `build/svgkit.py`, `build/widgets/`, `dga*`, `vSummary` | notes/diagrams.md | t4 t16 t17 t39 + `diagrams.py` |
| Reader features: highlights, part colours, skill map, screen words, links to claude.ai, PC layout | `hl*`, `chBanner`, `sk*`, `SW_RULES`, `claudeGate`, `sideRender` | notes/reader.md | t11 t12 t29 t36 t37 t40 |
| Practice tools: store, release, DevTools, bug hunt, API, SQL, exam, Git, interview, role plays, English, tracer | `build/store.json` … `build/english.json`, `sm* rel* dvt* bh* lab* sql* exam* git* iv* rs* eng* tr*` | notes/practice.md | t18–t23 t25 t26 t28 t32 t35 t38 |
| Playwright practice engine | `pw*`, `build/playwright.json` | notes/playwright.md | t27 t31 t33 |
| Offline app (PWA), service worker, export/import, own API key | `build/pwa.js`, `build/sw.template.js`, `build/build_pwa.py` | notes/pwa.md | tp1–tp4 |
| Look and feel, design tokens, the planned UI/UX redesign | `build/app.css`, templates in `app.js` | notes/ui-ux.md | t2 t5 t8 t29 t36 |
| Tests, harness, reading results | `build/harness.js`, `build/t*.js`, `build/run_checks.py` | notes/testing.md | — |
| Shipping, artifact republish | `.claude/skills/qa-ship/` | notes/shipping.md | — |
| Serena, `.ignore`, scripts, Windows quirks | `.serena/project.yml`, `build/artifact_diff.py` | notes/tooling.md | — |

## Rules

- Reader-facing text is Azerbaijani (Latin script). Keep the book's terminology; give the English term in parentheses on first use.
- Never edit `docs/` by hand: change the sources, rebuild, commit `docs/` together with the source change.
- Keep shared code safe for the claude.ai artifact sandbox: no external fetches, service workers or downloads outside `if (PWA)`.
- `app.js` is one IIFE: a second `function x` silently replaces the first, and CSS classes are global. Grep a new prefix
  (`\bhl[A-Z]`, `'hl-`, `.hl-`) before using it.
- Ids are positional (sections `c8s4`, quiz questions): a section added later carries its own id (`### 3.9. Title {#c3x1}`),
  new quiz questions go at the end. Saved progress is keyed by these ids.
- New reader content written by Claude (captions, model answers, scripts) gets one Opus reviewer agent before the PR: every such
  review so far found real errors (16–79). Code reviews by an agent are worth it for tricky DOM or engine changes.
- Nothing secret goes in the repo. The reader's API key lives only in their browser's localStorage.
- Run the relevant checks before pushing and say what could not be verified (real phone, inside claude.ai).

@HANDOFF.md

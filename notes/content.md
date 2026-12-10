# Book content and its data

- `book/book.md` — chapter text. `parse_book.py` splits it into chapters and sections (ids like `c8s4`, numbered by position),
  highlights code with Pygments, inserts diagrams after their anchor text and links glossary terms (`<button class="gt">`).
  Saved progress, notes, answers, highlights and every `*.json` below are keyed by these ids, so a section added later carries its
  own id in the heading (`### 3.9. Title {#c3x1}`) and the sections after it keep theirs. New quiz questions go at the end of a
  chapter's list (quiz ids are positional too).
- Glossary ids are frozen in `build/glossary_ids.json` (flash-card progress is keyed by them): a new term needs a line there, an
  alias in `parse_book.py` (`_al`) and an interview line.
- `build/ctfl.json` — ISTQB CTFL v4.0 map: the six syllabus chapters with their topics, each pointing to the sections that teach
  it (`#istqb`). `parse_book.py` checks every id. Source for CTFL claims: the official PDFs (syllabus v4.0.1, the BVA white paper);
  check the source, not memory — a memory audit once missed that 3-value BVA was wrong throughout the book.
- `build/deep/cNN.txt` — depth layers per section: `=== <sid>`, then `@qısa`, `@yadda` (3 bullets), `@dərin`, `@nümunə`,
  `@addımlar` (3–6 steps), `@növbən`.
- `build/interview.json` — "Müsahibədə belə de" line for every glossary term, keyed by the English term; a missing or unknown term
  is an error. Shown in the term sheet, the glossary (folded) and on flipped flashcards.
- `build/compare.json` — good / bad writing cards keyed by section id (`tag`, `bad`, `good`, `why`); attached as `sec.cmp`,
  rendered by `cmpHTML()` after the section text.
- `build/sorting.json` — drag-and-drop exercises keyed by section id: `order` (items in the right order) or `group` (`groups` +
  items with `g`); every item has a `why`. Pointer events with touch-action:none on the handles, tap-to-place and ▲▼ as fallbacks,
  edge auto-scroll while dragging. State lives in memory only.
- `build/interactive.json` — one interactive diagram per section id: `bva` (number line + slider + buggy-code switch; 3-value items
  follow the ISTQB count: 16, 17, 18, 19 where the classes meet at 17 and 18), `state` (states with x/y, events, `moves` = from →
  event → [to, note, "warn"?]), `dtable` (conditions + rules with `null` for "—") or `cover` (code, `stmts`, `branches`, `tests` with
  `lines`, `br`, `ret`; `t34.js` runs the code instrumented and compares). Rendered by `ixHTML()`; the BVA slider only redraws `.bva-out`.
- `build/answers/cNN.json` — the answer key, so the book works without Claude: one entry per exercise, keyed by its id (tasks
  `c8t1`, self-check `c8q1`, mini-tasks `<sid>m`): `a` model answer (Markdown; open tasks say it is a sample), `c` 2–5 self-check
  criteria, `h` hint (not for self-check). A missing, unknown or incomplete entry is an error. `ansPanel` / `ansShow` / `ansTick`
  in `app.js`; reading the answer and the ticks are saved in the answer doc (`v`, `m`). The first press on an empty answer only
  reminds the reader to try. `t30.js`.
- `build/quiz_*.json` — chapter quizzes.
- `build/lessons/cNN.txt` — lesson mode (notes/lessons.md): `=== <sid> [title]` = one lesson, keyed by its section id, then
  cards in order: `@kart öyrən <title>` (Markdown; a line `@xətt <lo> <hi|-> [step]` draws a number line xəta | qəbul | xəta,
  `@diqqət <text>` a warning box), `@kart yoxla` (question, `- [x]` / `- [ ]` options with one right, `@izah` explanation; or
  only `@sual q8-5` to reuse a quiz question), `@kart nümunə` (empty = the section's deep `@nümunə`/`@addımlar`; `nümunə c8s7` =
  that worked-example section, which the lesson then also covers), `@kart növbən seç|düz|cüt|variant` (seç: options, one or more
  `[x]`; düz: `@cavab a | b | c` in order, `@artıq x | y` distractors; cüt: `- left = right` lines, 3+; all need `@izah`),
  `@kart yadda` last (empty = deep `@yadda` + `@növbən` as the written task `<sid>m`; or own `- ` bullets, no written task).
  `parse_book.py` (6b) builds `BOOK.lessons[chId] = {order, ls: {sid: {title, num, secs, cards}}}`; a broken card is an error,
  5–8 cards is the aim (NOTE otherwise). Expected output: "lessons 7 cards 45".
- Expected `parse_book.py` output: "deep layers 209 missing 0", "answers 411 missing 0", "errors 0".

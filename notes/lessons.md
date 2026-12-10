# Lesson mode ("Dərs rejimi") — step-by-step course, pilot: chapter 8

The user wants the book to also work as a step-by-step course (small cards, instant feedback, XP), in the spirit of
language-learning apps — our own look, no other product's branding or mascot. Direction and screens were agreed on a design
canvas (claude.ai artifact https://claude.ai/artifact/FnMFL87PfqoEyBh6art65e, rows 2–3). This note is self-contained: build from it.

It started as a pilot on **chapter 8** (EP and BVA). On 2026-12-10 the user decided: lesson mode for **the whole book**, and a
redesign of **the whole site** in this look (notes/ui-ux.md). Lesson texts for the other chapters are written in parallel
sessions, one per part (rules below); the screens are built in one session, and the site redesign follows once the lesson
screens are merged (both change app.js/app.css). The reader stays: lesson mode is a second way into the same chapter, and the
full section text is always one tap away ("Dərindən oxu").

## Screens

1. **Chapter path** (entry: a "Dərs" / "Kitab" switch on the chapter's screen; keep the reader as default until the user decides).
   A vertical path of nodes: 8.1 … 8.6 (one lesson per section), then "Həll olunmuş nümunələr", "Sənin növbən" (written tasks,
   Claude checks), "Fəsil sınağı" (the chapter's existing quiz questions), "Təkrar" (the chapter's terms as flashcards).
   Node states: done (filled, check), current (ring, expanded card with type tags, "3 / 7 kart" bar and a "Davam et" button),
   locked (grey, lock). Each node shows type tags: Öyrən · Nümunə · Məşq · Praktika · Sınaq · Təkrar. Header: chapter progress
   bar "2 / 10", streak.
2. **Lesson player** (one section = one lesson of ~5–8 cards). Top: close, segmented progress (one segment per card), streak.
   Under it a kicker chip with the card type and "8.3 · 3 / 7". One big bottom button (56px) whose label follows the card:
   "Davam" · "Yoxla" (disabled until something is picked) · "Növbəti addım" (worked example) · "Yenidən keç" (end).
   Cards (in this order for a typical section — teaching dominates, checks sit between):
   - **Öyrən** (2–3 per section): one idea per card — title, 1–3 short paragraphs, optional code block, optional visual
     (number line, small table, existing diagram). Each has a secondary button "Anlamadım — Claude izah etsin" wired to the
     existing tutor action ("Sadə izah").
   - **Yoxla**: one single-choice question; after "Yoxla" the right option turns green, a wrong pick orange, others dimmed,
     plus a short explanation box ("Düzdür! …" / "Bir də bax. …").
   - **Nümunə**: the section's worked example — task box (+ code), then its steps revealed one at a time by "Növbəti addım";
     the newest step is outlined in the accent colour.
   - **Sənin növbən**: an interactive exercise (types below), checked on "Yoxla".
   - **Yadda saxla** (last): done badge, "+XP", streak chip, the section's remember-list, then two rows:
     "Dərindən oxu" (opens the reader at this section / its depth layer) and "Yazılı tapşırıq" (the section's written task,
     answered in a text box and checked by Claude like today's tutor flow).
3. **Exercise types** (the canvas has a working example of each):
   - `seç` — tap several tiles (grid of 3–4 columns, 60–64px tiles); e.g. pick the 2-value BVA set for "yaş 18–60".
   - `düz` — build a sentence from word tiles into an answer box; used tiles leave a grey placeholder of the same size;
     distractor tiles allowed; e.g. a bug title from the formula harada + nə baş verir + hansı şərtdə.
   - `cüt` — match pairs (two columns, tap left then right; a match greys both out, a miss flashes orange and counts a mistake;
     "Davam" unlocks when all pairs are found); e.g. status codes ↔ meanings.
   - `variant` — single choice (same as Yoxla).

## Content: reuse first, author only what is missing

For each section of chapter 8 the sources already exist:
- `book/book.md` section text → split into the 2–3 **Öyrən** cards (keep the book's wording; shorten, don't rewrite meaning).
- `build/deep/c08.txt` (`=== c8s1` … `c8s5`, `c8x1` = 8.6): `@qısa` (fallback for a short card), `@yadda` → **Yadda saxla**,
  `@nümunə` + `@addımlar` → **Nümunə**, `@növbən` → **Yazılı tapşırıq**, `@dərin` → "Dərindən oxu".
- `build/quiz_7_9.json` entries with `"s":"8.x"` → **Yoxla** and the chapter test.
- New: one **Sənin növbən** exercise per section and the card split. Put the authored part in a new source file that
  `parse_book.py` reads (proposal: `build/lessons/c08.txt`, same `=== c8sN` blocks and `@marker` style as `build/deep/`, e.g.
  `@kart öyrən`, `@kart yoxla`, `@kart növbən seç|düz|cüt`, with options marked `- [x]` / `- [ ]`). Record the format in
  notes/content.md. Validate it in the build like the other sources (unknown marker or missing answer = build error).

Pilot lesson 8.3 exactly as on the canvas (7 cards):
1. Öyrən "Baqlar sərhəddə gizlənir" — the `if (age > 18)` code from 8.3, "35, 50, 60 düz işləyir. Yalnız 18 yaşlı rədd edilir."
2. Öyrən "Sərhəd dəyəri nədir?" — number line xəta | qəbul | xəta with 17 | 18 … 60 | 61, and 17→xəta, 18→qəbul, 60→qəbul, 61→xəta.
3. Öyrən "2 dəyərli və 3 dəyərli BVA" — 17, 18 · 60, 61 vs 16, 17, 18, 19 · 59, 60, 61, 62, plus the "üç qat çox deyil" warning.
4. Yoxla — "Şifrə 8–20 simvol olmalıdır" → 7, 8, 20, 21 (Misal 2 of 8.3).
5. Nümunə — deep c8s3 `@nümunə`/`@addımlar` (password 8–16, buggy `length > 8 && length < 16`), 5 steps.
6. Sənin növbən `seç` — "50 AZN və yuxarı sifarişdə çatdırılma pulsuzdur", tiles 49 · 49,99 · 50,00 · 50,01 · 51 · 0,01,
   answer {49,99; 50,00} (Misal 3 of 8.3).
7. Yadda saxla — deep c8s3 `@yadda`; "Dərindən oxu"; "Yazılı tapşırıq" = deep c8s3 `@növbən` (kredit 500,00–20 000,00 AZN).
The user does not review card lists (decided 2026-12-10); one Opus reviewer agent checks each part's lessons before its PR.

## Writing the lessons of a chapter (rollout)

- Format: notes/content.md (`build/lessons/cNN.txt`); model: `build/lessons/c08.txt`. Section ids from `build/book.json`
  (`chapters[].sections[].id`) after a build, never guessed; quiz ids are `q<chapter>-<n>`, n = position in the chapter's list
  in `build/quiz_*.json`.
- One lesson per text section that has a deep layer (`=== <sid>`), 5–8 cards: 2–3 `öyrən` (the book's wording, shortened, one idea
  per card, 1–3 short paragraphs; code blocks, small tables, `@xətt` where they help), 1 `yoxla` (prefer `@sual` with that
  section's quiz question; else an own question with three plausible wrong options), `nümunə` (the deep example), 1 `növbən`
  exercise, `yadda` last. Vary the exercise types across a chapter: `seç` for picking values/items, `düz` for ordering steps or
  building a sentence (bug title, question, command), `cüt` for term ↔ meaning, code ↔ result, status ↔ meaning (3–5 pairs,
  unambiguous), `variant` otherwise. Tiles are short (≤ ~40 characters in `seç`/`düz`).
- Plus one lesson per chapter for its worked examples: `=== <first example section id> Həll olunmuş nümunələr` with an `öyrən`
  card stating the task, `nümunə <sid>` for each example section, 1–2 checks between them and own `yadda` bullets.
- No new facts: everything comes from the book, its deep layer, quiz and answer key. Keep the book's terms; the English term in
  parentheses on first use. An exercise must not be answered by the card before it, nor spoil the deep `@növbən` written task.
- Practice-heavy chapters (API, SQL, Playwright, Git, JavaScript) use the existing types with code blocks; if a section really
  needs another card type, use the nearest one and name the need in the PR body. Do not change the parser or app code.
- `python build/run_checks.py` must print "errors 0" and no `NOTE lesson` lines for the new files.

## How it is built (app.js `lm*`, app.css `.lm*`, t41)

- Data: `BOOK.lessons[ch] = {order, ls: {sid: {title, num, secs, cards}}}` from `parse_book.py` (6b). A chapter without a lesson
  file simply has no "Kitab | Dərs" switch.
- Path: view `lmpath` (`vLmPath`, `lmNodes`, hash `#ders-c8`). After the lessons come three nodes made from existing data
  (`lmVirtual`, ids `<ch>:t` tasks, `<ch>:q` quiz, `<ch>:r` review = the chapter's glossary terms + "Özünü yoxla"). A node opens
  when the one before it is done; done nodes can be replayed. The whole row is tappable (`.lm-nt::after`).
- Player: view `lmplay` (`vLmPlay`, `lmPlayHTML`, hash `#ders-c8s3`). `LMS` is the lesson being played, `LMS.cs[i]` the state of
  card i (in memory); `lmMain()` gives the bottom button's label, `lmGo()` what it does, `lmAct()` the picks. `lmRedraw` redraws in
  place and moves the focus. Helpers that need a chapter use `lmCh(id)`, never `secCh[id]` (the virtual ids are not sections).
- A wrong answer shows the right one and the lesson goes on (the mistake is counted). The last card finishes the lesson
  (`lmFinish`): XP, "Öyrəndim" for its sections, the quiz result in `P().quiz` as on the quiz page.
- Differences from the canvas: the end button is "Növbəti dərs" ("Yenidən keç" is a row on the card).

## Progress, XP, streak

As built: the `lm` doc = `{l: {id: {at, miss, done, rep}}, xp, day: {<day number>: XP}, tx: {<task id>: 1}}` (read it with
`LMD()`, which repairs a broken doc). XP: a lesson +15 the first time, +5 more without mistakes; worked examples +25; each written
task +10 once; quiz +2 per right answer above the old best; review +10; a replay +5, once a day per lesson. Streak = days in a row
with XP; today without XP keeps yesterday's count but the flame is out. Shown in the player, on the path and on "İrəliləyiş"
(`lmProgressHTML`); "İrəliləyişi sıfırla" clears it; export/import carries it.

The original wish:


Lesson progress (cards seen, exercises passed), XP (e.g. +15 per lesson, +25 with a worked example — keep it simple and
documented) and a day streak live next to the existing progress data, show on "İrəliləyiş", and travel with export/import
(update notes/pwa.md and the export test). Finishing a lesson also marks its section "Öyrəndim" in the reader.

## Look (light theme tokens from the canvas; derive dark ones and keep t36 contrast)

- Font for lesson mode: **Nunito** 600/700/800 (checked: has ə Ə ğ ı İ ş ç ö ü). Vendor it like the other faces (`fonts/`,
  fontsource) for the PWA and load it from Google Fonts in the artifact. Reader text keeps Literata.
- Ground `#F2F4FF`, cards `#FFFFFF` with `0 2px 0 #E1E3F5`, ink `#17163A`, ink-2 `#3D3F63`, muted `#55577A`,
  tile border `#D9DBF0` (+ `0 3px 0` same colour under tiles and the main button), radii 14–20px.
- Accent = the chapter's part colour (`--pc` from `[data-part]`; chapter 8 is part III, violet). Selected tile: accent-soft
  background + accent border.
- Right `#E2F6EA` / `#1B8A55` / text `#0F5132`; wrong `#FFEDE3` / `#C2410C` / text `#7C2D12`; dimmed text `#6B6E8E`;
  disabled button `#E3E1F7` with `#6B6799` text; streak flame `#F97316`, number `#C2410C`.
- No emoji; inline stroke SVG icons. Touch targets ≥ 44px. Kicker chips, not uppercase mono labels.

## Rules that still apply

notes/ui-ux.md "What must not break" (data-act hooks, ids, classes the tests query, t8 no overflow at 360/390 light+dark,
t29 PC layout, t36 contrast), phone first, `prefers-reduced-motion`, `lang="az"` with `<span lang="en">` for English words,
artifact limits (Google Fonts only, pinned CDN scripts, no external fetch). Don't read app.js/app.css whole (CLAUDE.md).

## Also fix while in content

`build/deep/c03.txt`, block `c3s7` `@addımlar` step 1: "**Limiti poz:**" should be "**Limiti pozma:**" (the step says the 4th
item must not go into Testing).

## Done = pilot shipped

- Chapter 8 path + all its lessons playable on a 390px phone, light and dark, in the PWA and the artifact page.
- Each exercise type checks answers; progress/XP/streak survive reload and export/import.
- New Playwright test for the lesson flow (start → each card type → finish), plus the existing area tests and t8 t29 t36.
- notes/content.md (lesson format), notes/ui-ux.md (new tokens/components) and HANDOFF.md updated; shipped with `qa-ship`.

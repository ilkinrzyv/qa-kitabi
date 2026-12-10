# Reader features

- Highlights (`hl*`, `#isareler`, `vHighlights`): a selection inside one block of the book's text shows the bar (`#selpill`: four
  colours `HL_K` y Vacib / g Termin / b Misal / p Sual with their names, "Qeyd", and "İzah et" when Claude is on; the buttons act on
  click, pointerdown only keeps the selection; below 380px the text buttons become icons). Blocks that can be marked carry
  `data-hl` (`m` main text, `q` short, `k` "Yadda saxla", `d` deep, `e` an example's task); a new template for book text needs it too.
  A highlight is stored by its text `t`, offset `o` in the block's text (diagrams and the player excluded, glossary links included)
  and 32 characters of context (`pre`, `suf`) in the `hl-<chapter>` doc; `hlFind` puts it back after a redraw or a small edit of the
  book (a short text needs some of its old context), one that cannot be found is listed as lost. UI that code puts inside a text
  block (the SQL run bar) must be in `HL_SKIP` or carry `data-nohl`, or it becomes part of the text. `hlScopeOf` pulls a range that
  ends at the next block's edge (triple click) back into its block. Like a marker pen, the same colour over a highlight merges with
  it, another colour paints over it (the old one keeps what sticks out); "Qeyd" keeps the colour it lands on. `hlList` drops items
  that are not well formed (ids must match `[a-z0-9]`). `hlPaint` runs after `vReader` and `refreshSec`; a tap on a mark (not in a
  link or another button) opens its sheet after 260 ms, so a double click still selects a word; the first mark of each highlight is
  focusable (Enter). The list (filters, jump, edit, copy) is also on the progress page and in the konspekt. `t40.js`.
- Part colours (end of `app.css`): `--p0` … `--p8` per part, light and dark, each at least 4.5:1 as text; `[data-part]` sets `--pc`,
  `--pc-soft`, `--pc-line`. They colour decoration and small labels only (home part list, the chapter banner `chBanner`, section
  numbers and the read bar through `body[data-part]`), never buttons or links, which keep `--accent`. `t36.js`.
- Skill map (`#bacariq`, `vSkills`, prefix `sk`): the chapters as a winding path in part bands; a node fills with learned sections
  (`chStats`), the next step is the first unfinished chapter, practice tools sit beside their chapter (`SK_TOOLS`, actions taken
  from `SIDE_PR`). Nodes and labels are HTML over an SVG path, so text never scales. In-app navigation keeps the old hash: a test
  that returns to `#bacariq` must leave it first. `t37.js`.
- PC layout (the "PC" blocks near the end of `app.css`, `sideRender`): from 1024px the tab bar is a left sidebar: an icon rail up to
  1279px, from 1280px a full sidebar that also lists the chapter's sections in the reader or the practice tools in the practice tab
  (drawn only at that width). Sheets open as centred dialogs, Ctrl+K and / open search. `render()` sets `body[data-view]` and
  `body[data-tab]`; a page widens itself with `--content` and places its existing children with CSS grid or columns in
  `@media screen and (min-width:…)` rules scoped to its `body[data-view="…"]`, so the phone layout and print stay untouched. A
  sticky pane is `top:72px` with `max-height:calc(100vh - 88px)`; its children need `flex-shrink:0`. Keep the phone's DOM order. `t29.js`.
- Offline app without a key: `claudeGate()` opens the artifact at `#<id>-<action>` (`#c3s4-simple`, `#c3-lesson`, `#c3-konspekt`,
  `#g12-term`); `routeHash()` there starts that action once (so a test must not use those hashes to just navigate). Only book ids
  travel in the link — typed text goes to the clipboard. The handoff needs the artifact republished from the same `app.js`. `t11.js`.
- Screen-words hint (`SW_RULES`): answers to items that ask for written results (`SW_TASK`) get an offline hint for opinion,
  ability, inference, "-malıdır", description-instead-of-value and bare-negation words; quoted text is skipped. `t12.js`.
- Store docs (`Store`, `defFor`): one doc per key in localStorage, synced to the artifact db under `data/users/<uid>/<key>`
  (`progress`, `prefs`, `cards`, `checks`, `chat`, `roleplay`, `iv`, `pw`, `en`, `bh`, `lm`, `notes-<ch>`, `ans-<ch>`, `hl-<ch>`). A new doc
  needs `defFor` and, to travel in export/import, `IMPORT_KEY`.

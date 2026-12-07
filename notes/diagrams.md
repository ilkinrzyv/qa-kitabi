# Diagrams, the step-by-step player, summary sheets

- `build/diagrams.py` — SVG diagrams registered with `reg(slug, sid, anchor, cap, d)`, drawn with `svgkit.py` (text measured with
  the vendored fonts in `fonts/`, overlap and overflow checks). `python build/diagrams.py` must report 0 issues. Colours are
  `var(--cds-…)` tokens that `figure.diagram` maps to the app's theme tokens. Five older hand-drawn SVGs live in `build/widgets/`
  (`DIAGRAMS` in `parse_book.py`, placed by `&#91;embedded content: …\]` lines in book.md).
- Step-by-step player ("Addım-addım izlə", `dga*` in `app.js`): in a diagram function `d.steps(...)` gives the captions (`x` in
  backticks = code) and `d.at(n, …)` puts what is drawn next into those steps (a part in several steps appears at the first and is
  lit again at the others; `d.at()` = always shown); `rect(..., grow=True)` is a bar that grows in its step. The older SVGs get
  their steps from `LEGACY` in diagrams.py (CSS selectors). `parse_book.py` adds `data-s` to the parts, `data-anim` and a hidden
  `ol.dga-steps` to the figure, and counts a step with nothing drawn, an unknown step, a selector that finds nothing or a caption
  over 220 characters as an error. The whole diagram stays the default view (print, summary sheets); the player is drawn by
  `dgaDecorate` in the reader only, one diagram plays at a time, nothing is saved. Lines draw in, a dot runs along the arrows,
  reduced motion turns both off. Past steps 45 % opacity, future 7 %. `t39.js` walks all 21 diagrams (96 steps).
- Captions were reviewed against the book: the book's terms are «defekt», «proqramçı», «retest», «doğru/yalan» budaqlar, Postman
  «Scripts → Post-response», «gövdə (body)», Blocked = «başqa problem mane olur», Not run = «qəsdən buraxılıb və ya növbəsi çatmayıb».
- To check a diagram's steps by eye cheaply, render all its steps side by side in one image (clone the SVG per step and set the
  `dga-c/p/f` classes) instead of one screenshot per step.
- Summary sheets (`vSummary()`; `#c3-xulase`, `#xulase` for all chapters): one printed A4 page per chapter, built from each
  section's `@qısa`, the chapter's first diagram, pitfalls, self-check and glossary terms. On `beforeprint` the sheets get `.paper`
  and `fitSheet()` lowers `--k` until each fits one page; `t17.js` prints all 21 to PDF and expects 21 pages. If `print()` is
  ignored (the claude.ai frame may not allow it), a help sheet links to the same sheet on GitHub Pages.

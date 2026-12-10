# Look and feel — and how to redesign it safely

The user plans a UI/UX redesign of the whole site. This note is the starting point: what exists, what code and tests depend on,
and a playbook. Reader-facing words stay Azerbaijani; the reader is a QA beginner on a phone first, a PC second.

## What exists

- One stylesheet `build/app.css` (~1600 lines, no framework); markup is HTML strings in `build/app.js` templates (`vHome`,
  `vReader`, `secHTML`, `vPractice`, sheets …). About 200 inline `style="…"` attributes in app.js templates — a redesign should move
  the ones it touches into classes.
- Fonts (Google Fonts, allowed in the artifact; the PWA caches them; a new one goes into `fonts/`, `build_pwa.py`, `build_page.py`
  and `harness.js`): Nunito (lesson mode), IBM Plex Sans (UI, `--f-ui`), Literata (reading text, `--f-read`),
  IBM Plex Mono (labels, code, kickers, `--f-mono`). Reader font size `--fs` 15–21px from the settings.
- Tokens on `:root`: `--bg --bg-2 --surface --surface-2 --ink --ink-2 --ink-3 --line --line-2 --accent --accent-ink --accent-soft
  --accent-line`, `--pass/--fail/--warn` (+`-soft`, `-line`), `--code-bg --code-ink`, syntax `--tk-*`, `--grid --shadow --scrim`,
  `--gut`. Defined five times: light `:root`; dark `@media (prefers-color-scheme:dark){:root:not([data-theme="light"])}`;
  `:root[data-theme="dark"]` (set by the claude.ai host); `html:root[data-app-theme="light|dark"]` (the reader's own setting).
  Part colours `--p0…--p8` repeat the same five blocks at the end of the file. Change all five, or first fold them into one light
  and one dark set.
- Other token users: diagrams map `--cds-*` (svgkit.py) to the app tokens inside `figure.diagram`; highlights use `.hl-y/g/b/p` with
  `--c` (solid) and `--bgc` (see-through marker); the skill map and chapter banners use `--pc*` from `[data-part]`.
- Layout: phone-first column `.wrap` (max 752px), bottom tab bar (60px). Breakpoints: 379, 520, 560, 600, 640, 700px (phone
  tweaks), 1024px (sidebar icon rail), 1280px (full sidebar with sections/tools, `sideRender`), 1800px. Per-page PC layouts live in
  `@media screen and (min-width:…)` blocks scoped to `body[data-view="…"]`. Sheets are bottom sheets on a phone, centred dialogs on PC.
- Components: `.btn` (`.primary .ghost .sm`), `.ibtn`, `.chip` (`.pass .fail .warn .acc`), `.card`, `.tile`, `.meter`, `.seg`,
  `.quizcta`, `.empty`, `.sheet` (`.sheet-head/-body/-foot`), `.toast`, `.selpill` (selection bar), `.prose` (book text), `.sec`
  (a section), `.ch-hero`/`.ch-banner`, `figure.diagram` + `.dga` (player).
- Lesson mode (`.lm*`, end of app.css; notes/lessons.md): its own tokens `--lm-*` (ground, card, ink, tile line, right, wrong,
  disabled, flame) on `.lm` and on `body[data-view^="lm"]`, in the same five blocks; accent = the part colour `--pc`; font Nunito
  600/700/800 (`--f-lm`). The look: a 3px ledge under tiles and the 56px button that a press pushes down. `.lm-sw` ("Kitab |
  Dərs") also sits on the chapter screen. t41 checks contrast ≥ 4.5 and no overflow on every card. The redesign moves the site to
  these tokens.
- Motion: keyframes `rise fade up pulse skpulse hlfl`; `prefers-reduced-motion` turns animation and transitions off globally
  (pseudo-elements need their own rule). Print: `@media print` hides chrome; summary sheets use `.paper` (A4).
- Accessibility rules already kept: text contrast ≥ 4.5:1 in both themes (t36 checks the part colours), `:focus-visible` outline in
  `--accent`, touch targets 34–48px, `lang="az"` on the page — English words in uppercase headings need `<span lang="en">` or the
  "i" renders as a dotted İ.

## What must not break (code and tests rely on it)

- Behaviour hooks: `data-act` attributes (one click listener routes them), element ids (`#view`, `#topbar`, `#tabbar`, `#sidectx`,
  `#selpill`, `#hl-n`, `#sq` …), `data-*` state attributes (`data-sec`, `data-hl`, `data-s`, `data-anim`, `data-part`). Restyle them;
  rename only together with app.js and the tests.
- Classes the tests query: many t*.js select by class (`.sec`, `.chrow`, `.quizcta`, `.hl-item`, `.dga-next`, `.sheet-head` …).
  Before renaming a class, grep it in `build/t*.js`.
- Tests that measure layout: t5 (footer and layout numbers), t8 (no horizontal overflow at 360/390, light and dark), t29 (PC
  sidebar and per-page grids), t36 (part colour contrast), t37 (skill map geometry), t39/t40 (player and selection bar fit 320px),
  t17 (21 printed pages). t2 and others only take screenshots (`build/shots/`).
- Artifact limits: fonts only from Google Fonts; scripts only the pinned CDN files (marked, DOMPurify, sql.js); no external fetch.

## Playbook for the redesign

1. Agree on the direction with the user first (2–3 options as pictures; the `frontend-design` skill helps). Write the new token
   set before touching components.
2. One area per PR: tokens and type → home → reader → practice tools → sheets and bars → PC layouts. Keep the phone's DOM order.
3. For each area: change CSS (and templates only where needed), run its tests plus t8, t29, t36
   (`python build/run_checks.py t8 t29 t36 …`), look at 390px and 1440px in light and dark, check print if sheets changed.
4. Keep reading comfort first: Literata body text, line length ≤ ~70 characters, the reader's font-size setting working.
5. Record new tokens, components and decisions here, so the next session does not have to rediscover them.

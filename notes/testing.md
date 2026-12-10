# Tests

## Running them

- `python build/run_checks.py` — build (parse_book, build_pwa, build_page, diagrams self-check) and a short summary.
- `python build/run_checks.py t39 t40` — build, then these tests. `--app` all of `npm run test:app`, `--pwa` the PWA tests,
  `--all` both (~15 min: start it in the background). `--no-build` skips the build. Exit code 1 if anything failed.
- Each step's full output goes to `build/shots/logs/<name>.log`; open one only when the summary says it failed.
- A test fails on a non-zero exit code or a non-empty `ERRORS [...]` / `errors [...]` list: some tests exit 0 with errors, so a
  green `npm run` alone is not enough. Lines like `"timeout": "1 failed … Error: …"` in t27/t31 are expected demo output.
- Setup once: `cd build && npm ci && npx playwright install chromium` (Playwright 1.63, Chromium).

## Harness

- `build/harness.js` `setup({ hash, w, h, mobile, dark, mock, initDB, wait })` loads `build/test.html` (from `build_page.py`) with
  local copies of the CDN scripts and fonts and a mock `window.claude` (`db` in `window.__mockDB` under `data/users/u_test123/…`,
  `user`, `sample` with canned replies; `mock: false` = Claude off). Returns `{ browser, ctx, page, errors }`; `errors` collects
  page errors and console errors.
- Pattern: `want(name, ok, got)` pushes to `ERRORS`; print `JSON.stringify(out)` and `ERRORS` at the end, `process.exitCode = 1`.

## Map

t1 home/reader/AI state · t2 practice, quiz, dark screenshots · t3 AI flows (selection bar «İzah et», quiz AI, hint, stop, error
codes) · t4 diagrams and footers · t5 layout numbers · t6 glossary links and figures · t7 role play with Claude, chapter 8 · t8 overflow 360/390 light+dark ·
t9 PC/mobile views of practice pages · t10 tutor with Claude off, reload · t11 links to claude.ai · t12 screen words · t13 good/bad
cards · t14 interview lines · t15 sorting · t16 interactive diagrams · t17 summary sheets/print · t18 store · t19 tracer · t20 bug
reports · t21 API · t22 SQL · t23 mock exam · t24 CTFL map and own section ids · t25 release · t26 DevTools · t27 Playwright tasks ·
t28 Git · t29 PC layout · t30 answer key · t31 Playwright framework · t32 interview and role plays · t33 Playwright edge cases ·
t34 work process topics, coverage widget · t35 English · t36 part colours · t37 skill map · t38 bug hunt · t39 step-by-step diagrams ·
t40 highlights · t41 lesson mode · tp1–tp4 PWA (notes/pwa.md).

## Lessons

- Hashes like `#c1-konspekt`, `#c3s4-simple` start a Claude action (`routeHash` AUTO): use the plain id to navigate.
- Close a sheet with `.sheet-head [data-act="sheet-close"]`; `.sheet [data-act="sheet-close"]` hits the backdrop under the panel.
- A tap on a highlight opens its sheet after 260 ms: wait ~450 ms in tests.
- Several items in one section: check by id (`data-hid`), not "the first mark".
- Timing-sensitive tests (t39's autoplay, t22's SQL) can fail under CPU load: run the suite alone, not beside another browser job.
- The full app suite takes ~12–13 min, the PWA suite ~2 min.

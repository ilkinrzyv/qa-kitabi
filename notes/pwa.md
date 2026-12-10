# Offline app (PWA)

- `PWA = window.QA_PWA` exists only in the offline build: guard PWA-only code with `if (PWA)` so the artifact keeps working.
- `build/pwa.js` — service-worker registration, install prompt, Claude through the reader's own Anthropic API key (Messages API,
  streamed SSE, `anthropic-dangerous-direct-browser-access`, default model `claude-opus-5-5`, `output_config.effort`), progress
  export/import. Its `sample()` keeps the artifact runtime's contract (`{text, truncated}` or a rejected `{code, message, text?}`), so
  app.js calls Claude the same way in both builds.
- `build/sw.template.js` — cache-first service worker; the build injects VERSION (content hash) and the precache list. Navigations
  are answered with the cached `./`. Each file is tried three times, and an install that was cut off continues where it stopped,
  because the cache belongs to one version. `pwa.js` shows «yüklənir» while a new version downloads, retries a failed install and
  checks for a new version when a tab comes back after an hour.
- Export / import (`exportData`, `importData`, `IMPORT_KEY` in app.js): carries `progress prefs cards checks chat roleplay iv pw en
  bh lm notes-* ans-* hl-*`. Import replaces everything local, so a doc missing from `IMPORT_KEY` is lost on import.
- `build/build_pwa.py` writes `docs/` and `dist/qa-kitabi-offline.zip` and prints the version (`YYYY.MM.DD-<hash>`, the hash of
  everything the app is made of). A rebuild with the same content keeps the old version (read from `docs/sw.js` before `docs/` is
  wiped), so a rebuild on another day does not offer readers an empty update; until 2026-12-08 the date alone changed it.
- Tests: `tp1` precache and offline reload, `tp2` no key → claude.ai handoff, own key, mocked Anthropic API, export/import (checks a
  highlight and the lessons come back), `tp3` sub-path hosting and update, `tp4` opened as a plain file, install card.

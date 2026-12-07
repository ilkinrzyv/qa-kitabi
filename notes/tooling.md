# Tooling and token habits

## Serena (semantic code tools, MCP)

- Configured in the Claude app; this project's settings are `.serena/project.yml` (committed). Languages: TypeScript (covers the
  JavaScript) and Python.
- Serena's TypeScript server skips every folder named `build`, where all the code lives. Workaround: a local junction
  `code` → `build` (created with `cmd /c mklink /J code build`, excluded in `.git/info/exclude`, not committed). With Serena use
  `code/…` paths: `code/app.js` is `build/app.js`, the same file. The built-in Read/Edit/Grep keep using `build/…` and do not
  follow the junction, so nothing shows up twice.
- Good for: reading or replacing one function of app.js (`s.lsp.find_symbol("hlAdd", relative_path="code/app.js",
  include_body=True)`), finding who calls a function (`find_referencing_symbols`), renames. Not needed for: text in JSON,
  Markdown or CSS (Grep), or a file you already read.
- Don't run Serena's onboarding and don't write Serena memories: the project docs are CLAUDE.md, HANDOFF.md and notes/.
- If Serena's edit tools and the built-in Edit disagree about whether a file was read, read the lines with the tool that will edit.

## Scripts

- `build/run_checks.py` — build + tests with a short summary (notes/testing.md).
- `build/artifact_diff.py old.html new.html` — compares two builds of the one-file page: which `<style>`/`<script>` blocks differ,
  and which book sections / fields changed (notes/shipping.md).
- `python build/diagrams.py` — the diagrams' self-check.

## Search scope

- `.ignore` (read by ripgrep, so by Grep) hides `docs/`, `dist/`, `libs/`, `fonts/` and `code/`. Glob does not read it: give Glob
  a path (`build/**/…`) or ignore `docs\…` hits. `build/book.json`, `build/test.html`, `build/shots/` and `node_modules/` are in
  `.gitignore`, which ripgrep also honours. Read such a file by its path if it is ever needed.

## Windows

- Python: venv `C:\Users\FeederZED\Desktop\qa-telim\.venv\Scripts\python.exe` (3.14) with `PYTHONUTF8=1` and
  `PYTHONIOENCODING=utf-8` (with `-I` also `-X utf8`). GitHub CLI: `C:\Program Files\GitHub CLI\gh.exe` (not on PATH).
- PowerShell 5.1: double quotes inside native-command arguments break — use « » in gh titles and pass texts with `-F` /
  `--body-file`. No `&&` in PowerShell 5.1. Long paths are off: keep temp work in short paths. Repo uses LF (`core.autocrlf=false`).

## Token habits (what made earlier sessions expensive)

- Long sessions: every message re-sends the whole conversation. Start a new session per task; HANDOFF.md carries the state.
- Reading big files whole, or big tool outputs (a full test log, the live artifact page): use the summaries and line ranges.
- Screenshots cost ~1–2k tokens each: look only when the change is visual; for many states compose one image.
- Agents: a 4-agent review used 0.5–0.9M tokens; a single Opus reviewer ~0.2M. Use one reviewer where it pays (reader content,
  tricky DOM/engine code), none for routine work.

---
name: qa-ship
description: Land a finished change in the QA Kitabı repo the way its owner wants — full checks, a branch, an Azerbaijani PR, merge without asking, branch deleted, the claude.ai artifact republished, HANDOFF.md updated. Use when a task in this repo is done and verified, or when the user says ship / merge / PR aç / birləşdir.
---

# Ship a change (QA Kitabı)

Background and reasons: notes/shipping.md. The user merges without approval once the work they chose is done; choosing new
work still needs their explicit pick. Paths below are relative to the repo root; use the venv Python (notes/tooling.md).

1. **Branch.** If on `main`: `git switch -c feat/<short-name>` (or `fix/…`, `chore/…`). Never commit to `main`.
2. **Full checks.** `python build/run_checks.py --all` in the background (~15 min). Fix every failure; a flaky timing test may be
   rerun alone (`python build/run_checks.py --no-build tNN`). Nothing merges with a failure.
3. **Docs of the change.** Update the area's note in `notes/` (and CLAUDE.md's map only if an area or test was added). New tests
   go into `build/package.json` → `test:app`. Rewrite HANDOFF.md (State / Next / Not verified, short) as it will be after the
   merge; the artifact version will be the live one + 1. This way the handoff ships with the PR.
4. **Commit.** `git status --short`; stage files by name, including `docs/` when it changed. Write the message to a NEW scratchpad
   file (Azerbaijani title and body, ending with the Co-Authored-By line from the session's attribution note), check the Write
   result, then `git commit -F <file>`.
5. **PR.** `git push -u origin <branch>`; write the body to a NEW file: «Nə dəyişdi», «Yoxlama» (which checks passed, reviews and
   what they found), «Yoxlanmayanlar» (real phone, inside claude.ai, …), ending with the Claude Code line. Then
   `gh pr create --base main --head <branch> --title '<Azerbaijani title, « » instead of double quotes>' --body-file <file>`.
   gh is `C:\Program Files\GitHub CLI\gh.exe`. Bind it with the ccd_pr tools if the app did not.
6. **Merge.** `gh pr merge <N> --merge --match-head-commit <full sha of the branch head>`, then
   `git push origin --delete <branch>`, `git switch main`, `git pull --ff-only`, `git branch -d <branch>`.
7. **Rebuild from main.** `python build/run_checks.py` (build only): `docs/` must be unchanged ("unchanged" in the summary).
8. **Artifact** (skip when `dist/qa-kitab.html` did not change, e.g. a docs-only PR):
   `python build/artifact_diff.py dist/qa-kitab.published.html dist/qa-kitab.html` — only the blocks and sections this PR touched may
   differ. Then claude-artifacts `get_artifact` (slug `4c53c326-9682-4fd5-93b4-513b9ee7843a`) for the live version, and
   `publish_files` with `slug`, `base_version`, `files: [{"as": "index.html", "path": "<absolute path of dist/qa-kitab.html>"}]`,
   `label: "<short title> (#N)"`; no `contract`. Never `read_artifact` the whole page (3.5 MB). Afterwards copy
   `dist/qa-kitab.html` to `dist/qa-kitab.published.html`.
9. **Memory.** Update the project-status memory (merge sha, artifact version, what is open). If the published artifact version
   differs from what HANDOFF.md says, correct it in the next task's PR.
10. **Report** to the user in short Azerbaijani: what changed for the reader, PR link, artifact version, what was not verified.

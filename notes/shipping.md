# Shipping a change

The `qa-ship` skill (`.claude/skills/qa-ship/SKILL.md`) runs these steps; this note explains the why.

- The user's standing rule (since 2026-11-07): one branch and one PR per task, PR text in Azerbaijani, and when the work is done
  and checked, merge it without asking, delete the branch, republish the artifact, then report briefly in Azerbaijani what changed
  and what could not be verified. Choosing *what* to build still needs the user's explicit pick.
- Never commit to `main` directly. Stage files by name (no stray tool files). Commit `docs/` with the source change.
- Commit messages and PR bodies: write each to a NEW file in the scratchpad (a Write onto an old file once failed silently and an
  old message was used), check the Write result, then `git commit -F` / `gh pr create --body-file`. PR body ends with
  `🤖 Generated with [Claude Code](https://claude.com/claude-code)`; commits end with the Co-Authored-By line.
- Merge: `gh pr merge N --merge --match-head-commit <full sha>`; delete the branch with `git push origin --delete <branch>` (not
  `--delete-branch`, which once closed a dependent PR); `git switch main && git pull --ff-only`; rebuild — `git status` must stay
  clean (docs/ equal to the commit).
- Sibling PRs cut from the same main: merge one by one; for each next branch `git merge main`, resolve, rebuild, full tests, push,
  wait for CLEAN. Conflicts repeat in: the `views` map, the section add-on chain in `secHTML`/`textBody`, `routeHash`, click cases,
  input handlers, `vPractice` cards, `ICONS`, `parse_book.py`'s book dict, `app.css`, the test list in `build/package.json`, all of
  `docs/` (take either side, then rebuild). Check the seam after additive blocks (`node -e "new Function(…)"` on app.js).

## Artifact republish (claude-artifacts MCP)

- The artifact is one file, `index.html`, slug `4c53c326-9682-4fd5-93b4-513b9ee7843a`, contract 0.2.90, capabilities db/sample/user.
- `get_artifact` gives the live version id (small). Never `read_artifact` the whole page: it is 3.5 MB (≈1M tokens).
- Diff locally instead: `python build/artifact_diff.py dist/qa-kitab.published.html dist/qa-kitab.html` — only the blocks the PR
  touched may differ, and the book JSON only in the sections the PR changed.
- `publish_files` with `slug`, `base_version` = the live version, `files: [{as: "index.html", path: <absolute path of
  dist/qa-kitab.html>}]`, a short `label`. Leave out `contract` (keeps the pin) — the capabilities carry forward.
- Then copy `dist/qa-kitab.html` to `dist/qa-kitab.published.html` (the baseline for the next diff; `dist/` is not committed) and note
  the new version in HANDOFF.md.

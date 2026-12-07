# Practice tools

- `build/store.json` — the practice store ("Mini Store", modelled on saucedemo.com, no real brand names): users, products,
  problem_user's bug labels, test cases (`start`, `pre`, `data`, `steps` with `on` = the event that ticks the step, `expect`/`see` =
  screen keys such as `title`, `badge`, `btn:<product>`, `item:<product>`, `error`, `field:<f>`, `result`, `bug` = title parts for
  the [harada] + [nə baş verir] + [hansı şərtdə] check) and section links. The shop's behaviour and problem_user's bugs are in
  `app.js` (`smEvent`, `SM_BUG`); after the last step the screen is recorded and the written actual result is compared with it.
  `#magaza`, `#magaza-tc04`. `t18.js` runs every test case and expects the computed status to equal `result`; `t20.js` the full
  bug reports (`reports`).
- Release test: `release` in store.json is build 1.1 (`#reliz`, `#reliz-tc06`): tickets (bug, key, the test case that retests it,
  its verdict), deferred defects, the smoke set, regression candidates (`need` + `why`), the regression's own bug (`bugs`: title
  check; its full report sits in `reports` with `user: ""`) and section links. 1.1's behaviour is in `smApply` (`st.ver`); checked
  runs land in `REL.runs`. `t25.js` runs every test case on 1.1 and walks the four stages.
- `build/devtools.json` — the DevTools practice (`#devtools`, `#devtools-dv3`): error_user's bug labels, 13.10's five rows and the
  tasks (`start`, `pre`, `steps`, `bug`, `net`/`con` = whether the evidence is a request / a console error, `ev`, `row`, `side`,
  `why`, `model`). The shop logs what it sends in `dvtEvent` / `dvtLoad`; a planted bug's request or console line carries the bug's
  key, and that is what the diagnosis checks. A new page clears both logs unless Preserve log is on. `t26.js` (two "Uncaught" lines
  in its output are the planted bug).
- `build/bughunt.json` — the bug hunt (`#bugov`, `#bugov-2`, `vHunt`, prefix `bh`): four store builds (2.1–2.4, `st.hunt` = level)
  with planted bugs and no test case — a charter, a timebox (`min`), the build's requirements (`spec` + the level's `add`) and tips.
  Each bug: label `t`, keyword groups `where` (any word), `what` and `when` (every group; `when` may be absent), accepted `sev`,
  `hint`, `why`, `model` title and `alt` titles. `parse_book.py` checks that the model and every alt identify their own bug and no
  model title also matches another bug of its level. The bugs are code: `bhApply` (hands the rest to `smBase` with problem_user's
  and error_user's old bugs fixed), `smDevHTML` / `smPrice`, `dvtEvent` / `dvtLoad` (build 2.3) and `BH_SEEN` (a bug is logged only
  when its evidence is on screen or in DevTools). A level opens at `need` found in the one before. Doc `bh`. `t38.js`.
- `build/api.json` — the practice API (`#api`, `lab*`): a REST API over the store's data answered inside the page, a Postman-like
  panel, five planted bugs. `t21.js`.
- SQL (`#sql`, `sql*`, `build/sql.json`): SQLite (sql.js) in the page; chapter 16's code blocks get a run bar (`.sql-run`, inserted by
  a MutationObserver, excluded from highlights). `t22.js`.
- Mock exam (`#imtahan`, `exam*`): 40 questions from chapters 1–12, 60 minutes, flags, keyboard. `t23.js`.
- `build/trace.json` — code tracer programs keyed by section id. `lang: js` steps have the line `l`, variables set `v`, dropped `x`,
  console output `o` and a note `n`; `t19.js` runs each program in Node and expects the same output and final values. `lang: pw`
  steps drive the store (`a`: goto / type / login / add) and check it (`c`: url, visible, error, badge, btn); the first failed check
  ends the test. `parse_book.py` pre-highlights every line.
- `build/git.json` — the Git practice (`#git`, `#git-g5`): file templates, tasks with a start repository (`commits` with `parents` /
  `set` / `br` / `mate`, `branches`, `head`, `work` / `index` overrides, `remote.branches`, `tracking`, `upstream`, `init: false`,
  `cfg: false`) and `checks` (init, head, branch, tree (+`re`, `not`), commits, lastOnly, untracked, ignored, msg, merge, pushed
  (+`re`), upstream, contains, clean; `moved: true` = only after a new commit). The terminal (`gitRun`) plays Git's commands with
  Git's own messages; `reset --hard` and `push --force` are refused with a reason. Done marks: `P().git`. `t28.js`.
- `build/interview_sim.json` — interview practice (`#musahibe`, `vInterview`): questions by category (`q`, `a`, `c` = 2–5 criteria,
  `sec` = target seconds, `s` = sections to review), presets (`take`) and linking sections. The term round uses `interview.json`.
  Doc `iv`. The score is the reader's own ticks and the page says so. `t32.js`.
- `build/roleplay_script.json` — seven role plays as choices, without Claude (`#ssenari`, `#ssenari-dev-works`, `vScript`): nodes
  with `opts` (`t`, `r`, `fb`, `q` 0–2, `k`, `f`, `to`, `fail`). Situation text and names stay in `RP` (`app.js`). Keep the best
  option's position varied: `t32.js` fails if pressing one letter passes a script.
- `build/english.json` — work English (`#ingilisce`, `vEnglish`, prefix `eng`): drills (`pick`, `build`, `write` with `need` regexes),
  a phrase book (speech only where the browser has it) and `rules` = typical mistakes as regexes (`err` blocks the done mark,
  `style` is a hint; quoted text is skipped). The page says the rules are a hint, not a grammar checker. Doc `en`. `t35.js`.

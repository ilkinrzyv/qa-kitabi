# Playwright practice engine (`pw*`)

- `build/playwright.json` — locator exercises (`#lokator-l5`: `start` state, `target` = the model locator, `why`) and test tasks
  (`#playwright-pw3`: `code` = starter, `model`, `hints`, `reqs`: pass / fail (`m` = the matcher it must fail on) / has / no (regex on
  the code) / state (page, cart, `w` = the settings page's state) / count / softs (`n` soft failures, test ran to the end)).
- The reader's code is parsed, never eval'd (`pwLex` / `pwParser` / `pwEval` / `pwStmt`; it reaches only `PW_VAL_M` and
  `PW_GLOBALS`): page, locators (role + accessible name, text, placeholder, label, test id = `data-test`, CSS, XPath, filter / first
  / last / nth), actions and web-first assertions with Playwright's strict mode, timeouts and error texts; a missing `await` is a lint
  error. Framework part: classes (`new`, `this`, methods), `for … of` and template strings, `base.extend` fixtures (`use`, clean-up),
  the `request` fixture on the practice API's `apiServe`, `storageState` (kept for one run), `test.step`; operators are not modelled.
  `pwDecorate` gives the shop's DOM saucedemo's data-test ids, so the book's code runs as written. Code and done marks: doc `pw`.
- Real page actions (19.18, 19.19; PW-14 to PW-19, `show: true` draws the page in the task) run on a model page,
  `https://ministore.test/settings.html`: `st.w` is its state, `pwSetHTML` its DOM, `pwWAct` its behaviour. check / uncheck,
  selectOption, hover, keyboard, setInputFiles (any path counts as a file), `page.on('dialog')`, `frameLocator` (a `[data-frame]`
  block plain locators cannot see into), `waitForEvent('popup')` and `waitForResponse` (`$wait`, resolved by `pwAwait`),
  `page.route` (covers goto / reload documents too), `expect.soft`, `test.beforeAll` / `afterAll`. A `$wait` nobody finished fails
  the test (`Test ended`). The file's variables are one object per run (`prog.vars`), with a for-of row on top; after a failed test
  the model does what a new Playwright worker does: afterAll, variables reset, beforeAll again. A failed beforeAll: the first test
  fails, the rest `did not run`, afterAll still runs.
- Expect failures read like Playwright 1.63 (`pwExpectFail`: `expect(locator).toHaveText(expected) failed`, aligned Locator /
  Expected / Received / Timeout, `Error: element(s) not found`, a Call log; `pwPreview` drops the model's own classes and data
  attributes); eleven were compared with real runs. PW-20 to PW-23 are debug tasks (19.20). Hooks inside `test.describe`,
  `toHaveScreenshot` and a few API names are refused with a reason (`PW_NOPE_HINT`) rather than faked. Known leftover: `beforeEach`
  inside `test.describe` applies to the whole file.
- Safety: the engine's own values are objects with `$`-keys, so the reader's code must never be able to make one: `pwBadKey`
  refuses such keys in object literals and assignments, `pwJson` drops them from `JSON.parse`, `pwGet` reads destructured params
  from plain data only. A new way to create an object from the reader's code has to keep this; `t33.js` tries the known ways out
  (a review once found a real sandbox escape here).
- Checking against real Playwright: `t33.js` cases were each run in real Playwright 1.63 on a local page with a real iframe,
  confirm(), popup and fetch. Real Playwright runs from `build/node_modules` (`playwright/test`, no `@playwright/test` package): a
  spec that requires the absolute path to `playwright/test` plus `node node_modules/playwright/cli.js test --config …` works. Check
  any engine change the same way. TypeScript samples were compiled with tsc 5.6 against Playwright 1.63 types in a scratch folder.
- Tests: `t27.js` (every model answer, the book's own Playwright programs from trace.json), `t31.js` (framework features, what the
  reader's code cannot reach), `t33.js` (edge cases, escapes).

# AlphaLearn Release 1 Implementation Plan

Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship AlphaLearn Release 1: the whole game engine (worlds, levels, lessons, puzzles, level tests, boss round, trade calls, timer and hints, money with losses, shop, streak, unlocking, four looks, offline) with World 1 (Chapters 1–3 and its boss) fully written.

**Architecture:** Start from a copy of Alpha Lab's code. Game rules are pure functions in `src/game/`. Content is data in `src/content/worlds/`, checked by a validator test. `src/progress/` is the only module that touches storage and turns player actions into ledger entries; the fund is computed from the ledger. Shared players (lesson, test, call, shop) render inside each look's `Shell`; each look supplies its own `Home` (world map) and `WorldView`.

**Tech Stack:** React 18 + Vite 5, plain JavaScript, React Router 6, Tailwind 3 + the hand-written shadcn components already in Alpha Lab, Recharts, vite-plugin-pwa, Vitest + React Testing Library, Playwright (Chromium via `PLAYWRIGHT_CHROME=/usr/bin/google-chrome`).

**Spec:** `docs/specs/2026-12-21-alphalearn-design.md`. Screens: the "AlphaLearn screens" canvas (Lab notebook look), kept outside the repo.

## Global Constraints

- Repo `SkIzazAhmed/alpha-learning`, branch `build-r1` off `main` (8f0dab4). Base code: Alpha Lab (`SkIzazAhmed/alpha-lab`) at `main` (62eeab4).
- Every commit authored and committed as `Sk Izaz Ahmed <233928135+SkIzazAhmed@users.noreply.github.com>` (repo-local git config, already set). No `Co-Authored-By` or other trailers. Never push.
- No text from the book, the PDF itself, or sentence-by-sentence rewording. Notes are written fresh from understanding; cite chapter (and page, checked against the book's PDF, which stays outside the repo). The PDF is never copied into the repo.
- No personal alpha IDs: keep Alpha Lab's SHA-256 digest guard and run it over all content.
- No hidden text aimed at answer-lookup tools.
- Storage key `alphaLearn.v1`; state `version: 1`.
- Starting fund `$10,000`. World multipliers: world n → ×n.
- Base payouts: lesson `1000`, puzzle `1500`, level test pass `6000`, boss clear `75000`, right trade call `4000` (×0.75 after hint 1, ×0.5 after hint 2), wrong trade call `-2500`, level-test retake fee `-1000` per retake after a fail. Each award id is paid at most once. Fund never below `0`.
- Running costs: `2%` of the fund per missed calendar day (local date), `-Math.round(fund * 0.02)` applied day by day; a day covered by a streak freeze is not charged; days before the first day played are never charged.
- Shop: streak freeze `20000` (hold at most `2`), test hint `15000` (one per attempt; crosses out two wrong options on one question), looks `scope`, `market`, `stickers` `100000` each; `notebook` is free and the starting look. Prices are not multiplied by world.
- Level test: draw `5` from a bank of at least `15`, pass with `4`. Boss: draw `10` from a bank of at least `30`, pass with `8`. Retake draws avoid the previous attempt's questions where the bank allows. Options shuffled per draw. First level-test attempt free; boss retakes free.
- Timer: counts up, never a limit, wall-clock from first display, survives reload and background. Trade-call hints at `30` s and `60` s. Test/boss "which lesson" nudge at `45` s.
- Daily goal: `2` lessons. A day is "played" when the player finishes a lesson, finishes a test or boss attempt, or answers a trade call.
- Unlocking: notes and lesson activities of every available level are always open. A level's trade calls and test unlock when its lessons are done; money for anything in a level counts only when `canEarn(level)` is true (first level of World 1; else previous level's test passed; first level of World n>1 needs World n−1's boss cleared). Boss opens when every level test in its world is passed.
- Trade calls: first answer is final for money; afterwards practice with fresh numbers and no money. Numbers are generated from the template with a seed saved at first display, so reloading does not reroll.
- Today's BRAIN thresholds when quoted: Delay 1 Sharpe ≥ 1.25, fitness ≥ 1.0, turnover 1–70%, correlation below 0.7.
- Accessibility as in Alpha Lab: text ≥ 16px, touch targets ≥ 44px, visible focus, reduced motion respected (money animation skipped), contrast ≥ 4.5:1. Sound off by default.
- Worlds 2–5 appear on the home screen as "Coming soon" in this release.

## Review Focus

1. **The device clock goes backwards or jumps several days.** `settle(today)` must never charge a day twice, never charge a negative span, and be a no-op when `today` is before the last settled day. Owner: Task 4 (`settleDays`) and Task 8 (`settle`).
2. **Two tabs act at once.** Merging must union ledger entries by id so nothing is paid or charged twice (`run:<day>`, `retake:<level>:<n>`, `call:<level>:<n>`). Owner: Task 8.
3. **Fund at or near $0.** A retake fee never blocks a retake (it takes the fund to 0); a purchase is refused when unaffordable; a wrong call at $1,000 leaves $0. Owner: Tasks 2 and 8.
4. **Reload mid-test or mid-call.** The same draw, the same answers so far, the same call numbers and the same timer start come back; reloading never escapes a wrong call or rerolls numbers. Owner: Tasks 8 and 10.
5. **Lesson finished while its level cannot earn yet.** It is marked done and pays $0; once the level can earn, finishing it again pays once. Owner: Task 8.

---

### Task 1: Scaffold from Alpha Lab

**Files:**
- Create: everything in the new repo, copied from Alpha Lab's working tree (exclude `.git`, `node_modules`, `dist`, local working notes, `docs/`, `playwright-report`, `test-results`).
- Modify: `package.json` (`"name": "alpha-learning"`), `index.html` (title and description "AlphaLearn: learn Finding Alphas by playing"), `vite.config.js` (manifest `name`/`short_name` "AlphaLearn", `background_color`/`theme_color` `#ffffff`), `README.md` (one paragraph saying what AlphaLearn is; the full README comes in Task 16), `src/progress/progress.js` (`STORAGE_KEY = 'alphaLearn.v1'`).

- [ ] **Step 1:** `git checkout -b build-r1`, copy with `rsync -a --exclude …`, keep `.gitignore`.
- [ ] **Step 2:** Make the renames above.
- [ ] **Step 3:** `npm install && npm test -- --run && npm run build`. Expected: all Alpha Lab tests pass (the storage-key test is updated to `alphaLearn.v1`), build succeeds.
- [ ] **Step 4:** Commit: `Start AlphaLearn from Alpha Lab's code`.

### Task 2: Money and ledger rules

**Files:** Create `src/game/money.js`, `src/game/ledger.js`, `src/game/money.test.js`, `src/game/ledger.test.js`.

**Interfaces — Produces:**
- `START_FUND = 10000`; `PAY = { lesson: 1000, puzzle: 1500, test: 6000, boss: 75000, callRight: 4000, callWrong: -2500, retake: -1000 }`; `HINT_FACTOR = [1, 0.75, 0.5]`; `PRICES = { freeze: 20000, hint: 15000, look: 100000 }`; `MAX_FREEZES = 2`; `RUNNING_COST = 0.02`.
- `payout(kind, world, { hints = 0 } = {}) -> number` (kind is a `PAY` key; `callRight` applies `HINT_FACTOR[hints]`; result rounded to whole dollars).
- Ledger entry: `{ id: string, amount: number, seq: number, kind: string }`.
- `addOnce(ledger, entry) -> ledger` (unchanged if `id` exists).
- `fundOf(ledger) -> number`: start at `START_FUND`, apply entries in `seq` order (ties by `id`), clamp at 0 after each.
- `mergeLedgers(a, b) -> ledger` (union by id; on clash keep `a`'s entry; sorted by `seq`, `id`).
- `has(ledger, id) -> boolean`.

- [ ] **Step 1: Write failing tests**, including:
  - `payout('lesson', 1) === 1000`, `payout('lesson', 2) === 2000`, `payout('boss', 2) === 150000`, `payout('test', 2) === 12000`, `payout('puzzle', 2) === 3000`.
  - `payout('callRight', 2) === 8000`, `payout('callRight', 2, { hints: 1 }) === 6000`, `payout('callRight', 2, { hints: 2 }) === 4000`, `payout('callWrong', 2) === -5000`, `payout('retake', 3) === -3000`.
  - `fundOf([]) === 10000`; `addOnce` twice with the same id leaves one entry.
  - Floor per step: from the $10,000 start, `-15000` then `+5000` gives `5000` (the first entry floors at 0).
  - `mergeLedgers` of two ledgers sharing an id keeps one; result order is by `seq`.
- [ ] **Step 2:** Run `npx vitest run src/game` — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5:** Commit: `Add money and ledger rules`.

### Task 3: Draws, scoring and trade-call templates

**Files:** Create `src/game/draw.js`, `src/game/tests.js`, `src/game/calls.js` and their `.test.js`.

**Interfaces — Consumes:** `rng(seed)` from `src/sim/random.js`.
**Produces:**
- `drawQuestions(bank, n, seed, avoid = []) -> [{ id, order }]`: `n` distinct question ids; ids in `avoid` are used only if the bank minus `avoid` has fewer than `n`; `order` is a permutation of that question's option indexes. Same arguments, same result.
- `PASS = { level: { n: 5, need: 4 }, boss: { n: 10, need: 8 } }`; `scoreAttempt(bank, draw, answers) -> number` (answers are option indexes in the original, unshuffled order, keyed by question id); `passed(kind, score) -> boolean`.
- `NUDGE_AT = 45`; `CALL_HINT_AT = [30, 60]`; `hintsAt(seconds) -> 0 | 1 | 2`.
- Call template shape (content): `{ id, vars: { name: { min, max, step } }, facts(v) -> [{ k, v }], setup: string, ask: string, profit(v) -> boolean, working(v) -> string, margin(v) -> number, h1: string, h2: string }`, where `margin(v)` is the relative distance from break-even (for the cost example, `|return − cost| / return`).
- `makeCall(template, seed) -> { vars, facts, profit, working }`: picks each var on its step grid from `rng(seed)`, re-picking with the same rng until `margin(vars) >= 0.1` (at most 50 tries; throws if none qualifies, which the content validator catches). Same template and seed, same call.

- [ ] **Step 1: Failing tests:** draws are deterministic for a seed; no duplicates; with a 15-question bank and `avoid` of 5, none of the 5 reappear; with a 6-question bank and `avoid` of 5, exactly one avoided id is reused; every `order` is a permutation; `scoreAttempt` counts right answers under shuffling; `passed('level', 4) === true`, `passed('level', 3) === false`, `passed('boss', 8) === true`, `passed('boss', 7) === false`; `hintsAt(29) === 0`, `hintsAt(30) === 1`, `hintsAt(60) === 2`; a sample turnover-cost template (daily return 0.04%, turnover 60%, cost 5 bps → profit; 20 bps → loss) gives the right `profit` and a `working` string with the computed cost; over 500 seeds `makeCall` never returns a call within 10% of break-even.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS).
- [ ] **Step 5:** Commit: `Add question draws, scoring and trade-call templates`.

### Task 4: Days, streak, running costs and unlocking

**Files:** Create `src/game/days.js`, `src/game/unlock.js` and their tests.

**Produces:**
- `dayKey(date) -> 'YYYY-MM-DD'` in the local time zone; `addDays(key, n) -> key`; `daysBetween(a, b) -> integer`.
- `settleDays({ settledThrough, firstDay, lastPlayed, streak, freezes }, today, fundBefore, ledgerSeqStart) -> { settledThrough, streak, freezes, entries }`: for every day `d` with `settledThrough < d < today` and `d >= firstDay` and not played: use a freeze if `freezes > 0` (streak kept), else streak becomes 0 and push `{ id: 'run:' + d, kind: 'run', amount: -Math.round(fund * 0.02), seq }` where `fund` is updated day by day. No-op when `today <= settledThrough` or `firstDay` is null.
- `recordPlay({ lastPlayed, streak }, today) -> { lastPlayed, streak }`: first play of `today` → streak `+1` if `lastPlayed` is yesterday or every day between was frozen (caller passes the settled state), else `1`; later plays the same day change nothing.
- `levelOrder(worlds) -> levelId[]`; `canEarn(progressView, levelId) -> boolean`; `bossOpen(progressView, worldId) -> boolean`; `levelPartsOpen(progressView, levelId) -> { calls: boolean, test: boolean }` (lessons done AND canEarn). `progressView` is `{ testsPassed: Set<levelId>, bossesCleared: Set<worldId>, lessonsDone: Set<lessonId> }`.

- [ ] **Step 1: Failing tests:** missed 3 days from $100,000 with no freezes → entries −2000, −1960, −1921 (rounding as specified) and streak 0; 2 missed days with 1 freeze → one charge, freezes 0, streak 0; 1 missed day with 1 freeze → no charge, streak kept; `today` before `settledThrough` → no entries; days before `firstDay` → no entries; across a month end and a year end `dayKey`/`addDays` are right; unlock: level 1-1 can earn, 1-2 only after test 1-1 passed, 2's first level only after boss 1, boss 1 opens only when all World 1 tests are passed.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS).
- [ ] **Step 5:** Commit: `Add days, streak, running costs and unlock rules`.

### Task 5: Content schema, validator and Chapter 1

**Files:** Create `src/content/worlds/index.js`, `src/content/worlds/1/ch1.js`, `src/content/validate.js`, `src/content/content.test.js`. Move Alpha Lab's personal-ID digest guard into `content.test.js`.

**Interfaces — Produces:**
- `WORLDS = [{ id: 1, name: 'Getting started', chapters: [1, 2, 3], available: true }, { id: 2, name: 'Design and evaluation', chapters: [4..18], available: false }, { id: 3, name: 'Extended topics', chapters: [19..25], available: false }, { id: 4, name: 'Today on BRAIN', chapters: [26..33], available: false }, { id: 5, name: 'A final word', chapters: [34], available: false }]`.
- `LEVELS` (available levels only) and `levelById(id)`, `worldById(id)`; level id `'w1-ch1'`.
- Level shape: `{ id, world, chapter, title, book: { chapter, page }, lessons: [Lesson], bank: [Question], calls: [CallTemplate] }`.
- Lesson: `{ id: 'w1-ch1-l1', title, notes: [string], example: string, remember: string, activities: [Activity] }` where Activity is `{ type: 'mcq', q, options, answer, explain }`, `{ type: 'order', prompt, steps: [string] /* in correct order */, explain }`, `{ type: 'match', prompt, pairs: [[term, meaning]], explain }` or `{ type: 'sim', lab: 'build-alpha' | 'fitness' | 'turnover' | 'overfit' | 'drawdown' | 'diversity', task: string }`.
- Question: `{ id, q, options: [string], answer: index, explain, lesson: lessonId }`.
- `validateLevel(level) -> string[]` (empty when valid): 3–4 lessons; each lesson's notes ≤ 150 words total, non-empty example and remember, ≥ 1 activity; ≥ 1 `order` or `match` activity per level; bank ≥ 15 with unique ids, 3–5 options, one in-range answer, non-empty explain, `lesson` naming one of the level's lessons; 1–2 call templates each with `h1`, `h2`, and `makeCall` producing a definite answer over 200 seeds.
- `validateBoss(boss)`: ≥ 30 questions, same question rules, `lesson` may name any lesson in the world.

- [ ] **Step 1: Failing tests:** `validateLevel` rejects a fixture with 14 questions, a question with two answers, a lesson with 160 words of notes, a level with no puzzle; accepts a minimal valid fixture. `content.test.js` runs `validateLevel` on every level in `LEVELS` and the digest guard over `JSON.stringify` of all content.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement the validator and `index.js`.
- [ ] **Step 4: Write Chapter 1 content.** Read Chapter 1 of the PDF; write 3–4 lessons in fresh words with own examples; at least one puzzle; the build-an-alpha simulator as one activity (`{ type: 'sim', lab: 'build-alpha', task: 'Build a complete four-part alpha' }`) if the chapter covers what an alpha expression is; 15+ bank questions of the spec's difficulty (no tricks, ≤ 2 steps, nothing that needs a memorised number); 1–2 trade-call templates; `book.page` from the PDF.
- [ ] **Step 5:** Run `npx vitest run src/content` — PASS.
- [ ] **Step 6:** Commit: `Add content schema, validator and Chapter 1`.

### Task 6: Chapter 2 content

**Files:** Create `src/content/worlds/1/ch2.js`; register it in `index.js`.

- [ ] **Step 1:** Read Chapter 2 of the PDF; write the level to the schema and rules in Task 5.
- [ ] **Step 2:** `npx vitest run src/content` — PASS.
- [ ] **Step 3:** Commit: `Add Chapter 2 content`.

### Task 7: Chapter 3 content and the World 1 boss bank

**Files:** Create `src/content/worlds/1/ch3.js`, `src/content/worlds/1/boss.js` (`export default { world: 1, bank: [...] }`); register both; `bossByWorld(id)` in `index.js`.

- [ ] **Step 1:** Read Chapter 3; write the level as in Task 5.
- [ ] **Step 2:** Write 30+ boss questions spread across Chapters 1–3, mixing ideas between chapters where natural.
- [ ] **Step 3:** `npx vitest run src/content` — PASS (now also `validateBoss`).
- [ ] **Step 4:** Commit: `Add Chapter 3 and the World 1 boss`.

### Task 8: Progress v1

**Files:** Replace `src/progress/progress.js`, `src/progress/progress.test.js`, `src/progress/ProgressProvider.jsx` (+ its test).

**Interfaces — Consumes:** Tasks 2–5. **Produces** `createProgress(storage, { now = () => Date.now() } = {})` returning:
- `get()`, `subscribe(fn)` (with the cross-tab `storage` listener as in Alpha Lab), `reset()` (keeps `theme`, `looks`, `sound`).
- State: `{ version: 1, theme: 'notebook', looks: { notebook: true }, sound: false, lessons: {}, activities: {}, calls: {}, tests: {}, bosses: {}, ledger: [], days: { firstDay: null, lastPlayed: null, settledThrough: null, streak: 0, played: {} /* day -> { lessons } */ }, notices: [] }`.
- `settle()` — runs `settleDays` for today; appends run entries; pushes a notice `{ id, text }` describing charges and freezes used. Called by the provider on mount and on `visibilitychange` to visible.
- `completeActivity(lessonId, index)`; `completeLesson(lessonId)` → pays `lesson:<id>` (and `puzzle:<id>` if the lesson has an `order`/`match` activity) only when `canEarn`, records play.
- `viewCall(levelId, n)` → saves `{ seed, startedAt }` on first view, returns them; `answerCall(levelId, n, profitGuess)` → first answer only: computes right/wrong from the saved seed, hints from `startedAt`, pays `call:<level>:<n>` only when `canEarn`; records play. Later answers return the result for practice without money.
- `startTest(kind, id)` → returns the current attempt or creates one `{ n, draw, answers: {}, startedAt: {} }`; charges `retake:<level>:<n>` for level tests when `n >= 2` and the previous attempt failed (only when `canEarn`); `answerTest(kind, id, questionId, choice)`; `markQuestionShown(kind, id, questionId)` (saves its start time once); `useHint(kind, id, questionId)` → spends one held hint, max one per attempt, returns the two option indexes to cross out; `finishTest(kind, id)` → scores, stores `{ passed, best }`, pays `test:<level>` / `boss:<world>` once when passed and `canEarn`, records play.
- `buy(item)` where item is `'freeze' | 'hint' | 'look:scope' | 'look:market' | 'look:stickers'` → refuses (returns `false`) when `fundOf(ledger) < price`, when freezes are at `MAX_FREEZES`, or when the look is owned; else appends `buy:<item>:<seq>` and updates inventory/looks.
- `setTheme(id)` only for owned looks; `setSound(bool)`; `dismissNotice(id)`.
- Selectors exported beside it: `fund(state)`, `view(state)` (the `progressView` of Task 4), `levelStatus(state, levelId)`, `todayGoal(state)`.
- Inventory is derived, never stored as counters: freezes = `buy:freeze:*` entries − `use:freeze:<day>` entries; hints = `buy:hint:*` − `use:hint:<kind>:<id>:<attempt>`; use entries have amount 0. `settle()` writes `use:freeze:<day>` for each frozen day.
- Merge on commit: union ledger via `mergeLedgers`, union completions, keep the earliest `calls[...]` record and the earliest test attempt per key and number.

- [ ] **Step 1: Failing tests** for each Review Focus item (1–5) plus: a lesson pays once; a call answered wrong costs and a second answer costs nothing; `buy('look:scope')` at $99,999 returns false; freezes cap at 2; a retake at fund $500 takes the fund to $0 and the attempt starts; reload (new `createProgress` on the same storage) restores an in-progress attempt and call seed; two stores on one storage both paying the same lesson give one entry.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS).
- [ ] **Step 5:** Commit: `Rebuild progress around the ledger`.

### Task 9: Lesson player and fund counter

**Files:** Create `src/play/LessonPlayer.jsx`, `src/play/activities/{Mcq,OrderPuzzle,MatchPuzzle,SimTask}.jsx`, `src/play/FundCounter.jsx`, `src/play/sound.js`, `src/labs/index.js` (move `LAB_LOADERS`/`LABS` here keyed `build-alpha`, `fitness`, `turnover`, `overfit`, `drawdown`, `diversity`), tests in `src/play/play.test.jsx`.

- Lesson flow as on the canvas: notes, example, line to remember, then each activity; a wrong MCQ shows the explanation and allows retry at no cost; order puzzles are tap-in-order with "Start over"; match puzzles pair by tapping a term then a meaning; sim tasks embed the lab and complete on its `onChallengeWon`. Finishing calls `completeLesson` and shows the lesson-done view (money paid or "earning opens after <level>"), streak and goal.
- `FundCounter`: shows `fund(state)`; on increase plays the bills-into-counter animation (skipped under reduced motion) and, if `sound` is on, a short Web Audio blip from `sound.js`; it is a link to `/shop`; `aria-live="polite"` announces changes.

- [ ] **Step 1: Failing tests:** a lesson with an MCQ, an order puzzle and a match puzzle can be completed by clicks and pays $1,000 + $1,500 in World 1; a wrong pick shows `explain` and changes nothing in the ledger; a lesson in a level that cannot earn completes and pays $0 with the "earning opens" message; `FundCounter` shows `$10,000` on a fresh state.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS).
- [ ] **Step 5:** Commit: `Add the lesson player and fund counter`.

### Task 10: Test, boss and trade-call players

**Files:** Create `src/play/TestPlayer.jsx` (props `kind: 'level' | 'boss'`, `id`), `src/play/CallPlayer.jsx` (props `levelId`, `n`), `src/play/useClock.js` (`useClock(startedAt) -> seconds`, ticking each second while mounted, computed from wall-clock), tests.

- Test: question counter, progress pips, options in draw order, 45 s nudge naming the lesson, "Use hint (n left)" button crossing out two wrong options, retake screen stating the fee (or "free" for the first retake of a boss), pass screen with money and what opened, fail screen with score and "Retake with new questions" / "Look at the notes first".
- Call: as on the canvas: setup, facts grid, ask, reward line updating with hints, clock, hint boxes at 30/60 s, Profit/Loss buttons, result with amount and working; once answered, "Practice with new numbers" (no money).

- [ ] **Step 1: Failing tests** (fake timers + injected `now`): hints appear at 30 and 60 s and the shown reward goes $4,000 → $3,000 → $2,000 in World 1; reloading mid-call shows the same facts; a wrong answer shows −$2,500 and a second visit offers practice only; a test passes with 4 right and pays $6,000; failing then retaking shows a $1,000 fee and a draw with none of the previous 5; the nudge appears at 45 s; the shop hint crosses out exactly two wrong options and is disabled after one use.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS).
- [ ] **Step 5:** Commit: `Add test, boss and trade-call players`.

### Task 11: Routes, level page, shop, settings; remove the stations

**Files:** Modify `src/App.jsx`, `src/routes/*`, `src/themes/index.js` and each theme's `index.js` (export `{ Home, WorldView, Shell, PickerTile, loadFonts }`; `StationShell` renamed `Shell` with props `{ title, back: { to, label }, children }`). Create `src/routes/{World,Level,Lesson,Call,Test,Boss,Shop}.jsx`. Delete `src/station/`, `src/content/stations.js` (keep `BUILD_PARTS`, `assemble`, `FITNESS_PRESETS`, `THRESHOLDS_NOTE` in `src/content/labs.js`), `src/routes/Station.jsx`, `src/routes/PickLook.jsx`, station tests and `extraStation.test.jsx`.

- Routes: `/`, `/world/:id`, `/level/:id`, `/lesson/:id`, `/level/:id/call/:n`, `/level/:id/test`, `/world/:id/boss`, `/shop`, `/settings`; unknown → `/`. No look gate: the starting look is `notebook`.
- Level page: chapter title and book reference, lessons with done marks, trade calls and test with their lock reasons, "Notes open · earning opens after <level>" when `canEarn` is false.
- Shop: as on the canvas; owned looks show "Use" (sets theme) instead of a price.
- Settings: look switcher among owned looks (PickerTiles), sound toggle, reset (confirm dialog), "Progress is saved in this browser only."
- Home must show notices from `settle()` and the one-line honesty note on first visit ("Nothing here is a prize: copying answers only skips the learning.").
- `RouteChange` titles updated for the new routes.

- [ ] **Step 1: Failing tests** in `routing.test.jsx`: each route renders; `/level/w1-ch2` shows the lock reason before ch1's test is passed; buying a look and choosing it in Settings switches `data-look`; Settings sound toggle persists.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS). `npm run build` succeeds.
- [ ] **Step 5:** Commit: `Route the game and remove Alpha Lab's stations`.

### Task 12: Lab notebook look

**Files:** `src/themes/notebook/{Home,WorldView,Shell}.jsx`, `tokens.css`, test.

- Follow the canvas screens 1–2 and the shared players' styling: graph paper, red margin, Schibsted Grotesk + Caveat, green fund pill, streak flame, goal ring, world list with "Coming soon" for worlds 2–5, level rows with lesson dots and sim tags, boss card.
- [ ] **Step 1: Failing test:** Home shows the fund, streak, goal "0/2", five worlds with four "Coming soon"; WorldView for World 1 lists three levels and the boss card with its lock reason.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS); `expectScopedCss` passes.
- [ ] **Step 5:** Commit: `Build the Lab notebook look for AlphaLearn`.

### Task 13: Signal scope look

As Task 12 for `src/themes/scope/`, adapting Alpha Lab's scope home (channels become worlds, traces show progress). Same test shape. Commit: `Build the Signal scope look for AlphaLearn`.

### Task 14: Market page look

As Task 12 for `src/themes/market/`, adapting the candle-chart home (one candle per level, fund as the headline price). Commit: `Build the Market page look for AlphaLearn`.

### Task 15: Sticker album look

As Task 12 for `src/themes/stickers/`, adapting the album home (a page per world, a sticker per level, boss as the gold sticker). Commit: `Build the Sticker album look for AlphaLearn`.

### Task 16: End to end, offline, README, deploy files

**Files:** `e2e/smoke.spec.js`, `e2e/offline.spec.js`, `README.md`, `vercel.json` (keep Alpha Lab's), `src/content/` untouched.

- Smoke (iPhone 13 project): open `/`, finish World 1 Chapter 1's lessons, answer a trade call, pass the level test by reading the right answers from `src/content/worlds/1/ch1.js` (import the module in the spec), see the fund rise, reload, everything is still there.
- Offline: as Alpha Lab's (second load controlled by the service worker, then offline reload works).
- README: what AlphaLearn is, the rules in plain words (money, losses, streak, tests), how to run it, how to add a chapter (file, register, `npx vitest run src/content`), that the book is cited not included, MIT.

- [ ] **Step 1:** Write the specs; run `PLAYWRIGHT_CHROME=/usr/bin/google-chrome npx playwright test` — PASS.
- [ ] **Step 2:** `npm test -- --run && npm run build` — PASS.
- [ ] **Step 3:** Commit: `Add end-to-end checks and the README`.

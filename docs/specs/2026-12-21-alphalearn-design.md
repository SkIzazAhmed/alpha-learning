# AlphaLearn: design

Date: 21 Dec 2026. Owner: Sk Izaz Ahmed.
Screens: the "AlphaLearn screens" design canvas, kept outside the repo (home, world, lesson, puzzle, level test, lesson done, shop, trade call), drawn in the Lab notebook look. It fixes each screen's parts, flow and wording style; the build follows it for Lab notebook. The other three looks build their world map and world screen in the style of their Alpha Lab home (scope channels, market candle chart, sticker album) with the same parts.

## Why this exists

Izaz and most of his batchmates don't like reading books, but they like games. AlphaLearn teaches the whole of *Finding Alphas* (Tulchinsky et al., 2015) as a game, so someone who never opens the book still learns every chapter, and someone who is reading it can switch over whenever the book gets boring. It is for WorldQuant BRAIN beginners, so the point is being able to make real alphas, not just to have "read" the book.

It is a separate app from Alpha Lab (`SkIzazAhmed/alpha-lab`, six stations). Alpha Lab stays as it is. AlphaLearn lives in `SkIzazAhmed/alpha-learning` and deploys separately on Vercel.

Success looks like this: a batchmate who has never used BRAIN plays a few lessons a day, clears World 1 in their first week, keeps a streak going, and can explain each chapter's main idea in their own words.

## Goals

- All 34 chapters as levels, grouped into the book's five parts as five worlds.
- Learning by doing: every lesson ends in something to answer, order, match or play with. Reading is short and supports the doing.
- A game loop that brings people back: daily streak and goal, money that grows and can be spent, level tests that gate progress, boss rounds, trade calls.
- Difficulty "a bit hard, never too hard": fair for beginners, no trick questions.
- The four looks from Alpha Lab, phone-first, installable, works offline, progress saved in the browser.

## Non-goals

- Leaderboards and comparing players. Accounts, sign-in, cloud sync and the admin view are now covered by `docs/specs/2026-12-22-accounts-sync-design.md`.
- Real money of any kind. The fund is a game score.
- Teaching BRAIN's UI click by click, or connecting to BRAIN.

## Anti-goals (a failure even if it works)

- Any of the book's text, the PDF, or sentence-by-sentence rewording of it. Notes are written fresh from understanding: own order, own examples, own words. Each level names its chapter (and page where checked against the PDF).
- Hidden text or tricks meant to make answer-lookup tools give wrong answers. Cheating is made not worth it instead (see "Keeping it honest").
- Izaz's personal alpha IDs or account data anywhere.
- Questions that are trick questions, depend on memorising a number from the notes, or need more than two steps of reasoning.
- Anyone other than Izaz appearing as an author or contributor. Every commit is authored and committed as Sk Izaz Ahmed `<233928135+SkIzazAhmed@users.noreply.github.com>`, with no co-author lines or other trailers.

## Approaches considered

| Decision | Chosen | Also considered | Why |
|---|---|---|---|
| Starting point | Copy Alpha Lab's code into the new repo as the base | Merge into Alpha Lab; build from scratch | Keeps the looks, progress module, offline support, simulators and test setup. Merging would make Alpha Lab heavier and Izaz wants two sites. Scratch rebuilds weeks of work for nothing users notice. |
| Content | Data files separate from game code | Content inside components; a CMS | Content is ~90% of the work. Data files can be reviewed and fixed without touching code, and tests can check every file. A CMS is overkill for one author. |
| Shipping | Engine + World 1 first, then one world per release (World 2 in two halves) | Everything at once | Friends can play within days; rules (amounts, timings) can be tuned from real use before 31 more chapters are written. |
| Stack | Same as Alpha Lab: React 18 + Vite, JavaScript, React Router, Tailwind + hand-written shadcn components, Recharts, vite-plugin-pwa, Vitest + RTL + Playwright | — | Already chosen and proven for Alpha Lab. |

## The game

### Worlds and levels

| World | Chapters | Name |
|---|---|---|
| 1 | 1–3 | Getting started |
| 2 | 4–18 | Design and evaluation |
| 3 | 19–25 | Extended topics |
| 4 | 26–33 | Today on BRAIN (the book's WebSim part, rewritten for today's BRAIN and labelled "updated from the book") |
| 5 | 34 | A final word |

Each chapter is one level. A level has, in this order:

1. **3–4 lessons**, about five minutes each. A lesson is a few short notes (one idea, an example, one line to remember), each followed by an activity: a multiple-choice question, a puzzle (order the steps, match term to meaning, spot the odd one out, pick the overfit backtest), or a simulator task.
2. **1–2 trade calls**, unlocked once the lessons are done.
3. **The level test**, unlocked once the lessons are done.

A **boss round** closes each world. It opens once every level test in the world is passed. Clearing it is what opens the next world's first level for earning (its notes are open anyway). World 5 has one chapter; its boss round covers the whole book.

### Tests

- **Level test:** 5 questions drawn from that level's bank. 4 right to pass. Passing opens the next level's test, trade calls and money.
- **Fail:** retake just the test (lessons are not redone) as many times as they like, with a fresh draw of 5. The draw avoids the questions from the previous attempt where the bank allows. The first attempt is free; each retake after a fail costs a retake fee (see Money).
- **Boss round:** 10 questions drawn from the world's boss bank. 8 right to clear the world. Same retake rule.
- A boss round has no retake fee.
- Answer options are shuffled on every draw.

### Trade calls

- A short situation with numbers ("this alpha earns X a day, trades Y of the book, costs Z per dollar") and one question: profit or loss?
- Each call mixes ideas from across the chapter's lessons, needs at most two steps of reasoning, uses round numbers, and never needs more than a multiplication or comparison. World 1 is nearly one step; from World 3 calls combine two ideas.
- The answer follows from the numbers and the chapter's idea, never from luck. After answering, the working is shown, right or wrong.
- Chapters without natural numbers (for example Chapter 34) use scenario calls ("a quant keeps tweaking until the backtest looks perfect; profit or loss out of sample?").

### Timer and hints

- A clock counts up on trade calls and on each test question. It is never a time limit. It counts real time from when the question first appeared, including time the app is in the background, and survives a reload (the start time is saved), so stepping away to look the answer up still costs time. An unfinished test attempt is saved with its draw and resumes where it was.
- **Trade calls:** at 0:30 hint 1 (which lessons to use), at 1:00 hint 2 (the method). The reward for a right call drops to 75% after hint 1 and 50% after hint 2. The wrong-call loss is unchanged.
- **Tests and boss rounds:** at 0:45 a nudge says which lesson the question comes from. It never narrows the answer and costs nothing.
- **Shop hint** (bought): crosses out two wrong options on one test question, at most one per test or boss attempt.

### Money

- Called the player's fund. Starts at $10,000. Shown on every screen; tapping it opens the shop.
- Payouts are multiplied by the world number (World 1 ×1 … World 5 ×5):

| Earned by | Base amount |
|---|---|
| Finishing a lesson (first time) | $1,000 |
| Solving a puzzle (first time) | $1,500 |
| Passing a level test (first time) | $6,000 |
| Clearing a boss round (first time) | $75,000 |
| Right trade call | +$4,000 (75% after hint 1, 50% after hint 2) |
| Wrong trade call | −$2,500 |
| Retaking a level test after a fail | −$1,000 per retake |

- Each award is paid once, ever. Replaying lessons, puzzles, calls or tests is allowed for practice and pays nothing.
- Each trade call can be answered for money once, and the first answer is final: a wrong call's loss stands and that call can never pay its bonus later (decided by Izaz). After that it is practice, with fresh numbers.
- **Running costs:** for every calendar day the player doesn't play (no lesson, test attempt or trade call), the fund loses 2%, like a real fund's fees. It is charged when they next open the app, one day at a time (so 3 missed days is 0.98³). A day covered by a streak freeze is not charged. Days before their first day of play are never charged. The home screen says what was charged and why.
- The fund never goes below $0. A loss bigger than the fund takes it to $0. A retake fee never blocks a retake: with less than the fee, the retake takes the fund to $0.
- Money flies into the counter with a short animation (skipped under reduced motion) and a short sound. Sound is off by default and switched on in Settings.

### Shop

| Item | Price | What it does |
|---|---|---|
| Streak freeze | $20,000 | Covers one missed day: the streak survives and no running cost is charged. Hold at most 2. |
| Test hint | $15,000 | Crosses out two wrong options on one test question. One per attempt. |
| Look: Signal scope / Market page / Sticker album | $100,000 each | Switches the whole app's look. Lab notebook is free and the starting look. |

Prices are fixed (not multiplied by world). Buttons are disabled when the fund is too low. Purchases cannot be undone.

### Streak and daily goal

- A day counts when the player finishes at least one lesson, test attempt or trade call that day (their own local date).
- Daily goal: 2 lessons. Shown as a ring on the home screen.
- Missing a day uses a streak freeze automatically if they hold one; otherwise the streak goes back to 0 and that day's running cost is charged.

### Unlocking

- Every level's notes and lesson activities can be opened at any time ("open to read").
- A level's trade calls, test and any money only count once the previous level's test is passed, in order ("locked to earn"). Locked parts show which level to pass first.
- World 1 Level 1 is open from the start.

## Keeping it honest

- No leaderboard and no real prizes, so copying answers only cheats the copier. The first screen says so in one line.
- Trade calls are templates with number ranges and a formula; numbers are generated fresh on every attempt and the right answer is computed. A shared screenshot does not match anyone else's numbers.
- Test banks: at least 15 questions per level and 30 per boss, shuffled options, and where it fits generated numbers too.
- Speed pays: the full trade-call reward needs an answer within 30 seconds.
- Some questions use a simulator state ("set decay so turnover is under 20%, then…"), so the answer depends on what the player just did.

## Content

- Per level: 3–4 lessons; each lesson's notes under about 150 words plus one example and one line to remember; 1 puzzle at least; 15+ test questions; 1–2 trade-call templates; timed-hint text for each call and each test question (which lesson it comes from).
- Per world: a boss bank of 30+ questions written across the world's chapters.
- Every question has an explanation shown after answering.
- Simulators from Alpha Lab are reused where they fit: build-an-alpha (Ch 1–2), turnover (Ch 9), overfitting (Ch 10), drawdowns (Ch 13), diversity (Ch 15), fitness tuner (World 4, results chapter).
- World 4 explains today's BRAIN (settings, metrics, thresholds: Delay 1 Sharpe ≥ 1.25, fitness ≥ 1.0, turnover 1–70%, correlation below 0.7) and marks those facts "as of Dec 2026".
- The author writes the content from the book (a PDF kept outside the repo, never committed), checking each chapter reference and page against it. Izaz reviews each world's content before it is released.

## How it's built

- Copy Alpha Lab's `main` into the new repo as the first code commit (history not carried over), rename the app, and change the storage key. Alpha Lab's six stations, their routes and station content are removed; its simulators are kept as components a lesson can embed with a task.
- `src/content/worlds/<n>/<chapter>.js`: notes, activities, question bank, trade-call templates, hints. Content tests check counts, that every question has exactly one right answer and an explanation, that templates always produce a definite answer, and that no personal IDs or book passages appear.
- `src/game/`: pure functions for draws, scoring, payouts, the ledger, streak days and unlock rules, unit-tested.
- `src/progress/`: still the only module that touches storage. One versioned object under `alphaLearn.v1`: completed lessons, puzzles and calls, test and boss results, a ledger of paid awards (each with a unique id so nothing is paid twice), purchases and inventory, streak state, theme, sound setting. The fund is computed from the ledger. Cross-tab merge is a union of ledger entries and completions.
- Looks: each look supplies Home (world map) and World screen layouts; lessons, tests, calls, shop and settings are shared components styled through each look's tokens.
- PWA, offline, fonts, routing, Vercel and the commit identity work as in Alpha Lab. New Vercel project from `alpha-learning`.

## Release 1 (this build)

The whole game engine (worlds, levels, lessons, puzzles, tests, boss, trade calls, timer and hints, money, shop, streak, unlocking, four looks, offline) and the content for World 1 (Chapters 1–3 and its boss). Later worlds show on the home screen as "coming soon".

## Testing

- Unit tests for every function in `src/game/` and `src/progress/`: payouts per world, once-only awards, the $0 floor, retake fees, running costs over several missed days with and without freezes, hint reductions, streak days across midnight and a frozen day, 4/5 and 8/10 pass rules, draws avoiding the previous attempt, unlock order.
- Content tests as above.
- Component tests: a lesson pays once, a failed test can be retaken with new questions, the shop disables unaffordable items, the timer shows hints at the thresholds.
- Playwright on a phone-sized screen: finish a World 1 level, pass its test, see money paid, reload, everything is still there; and the offline check from Alpha Lab.

## Left to the builder

Component and file names inside the structure above, exact Tailwind tokens, icons within each look's style, puzzle formats per lesson, and copy edits that keep the meaning. Anything that changes what a player sees, earns or pays goes back to Izaz.

## Decided by Izaz on 21 Dec 2026

The whole book as a game for friends who don't like reading; notes in fresh words; streaks, levels and boss rounds, puzzles; no leaderboard; level tests of 5 with 4 to pass and retake-only on a fail with new questions; boss rounds by the same rule, harder (8 of 10); notes open to read, earning locked in order; money like his teacher's GTA lab, spendable on extras; 1–2 trade calls per chapter, profit or loss from data, bonus when right and a loss when wrong, mixing the chapter's lessons, a bit hard but not too hard; a count-up timer with hints past a threshold; anti-cheating by design rather than tricking lookup tools; a wrong trade call is final; losses come from wrong trade calls, a retake fee on level tests, and 2% running costs per missed day; build on Alpha Lab's code; World 1 first.

## Calls made in this design (check these)

- Payout table, starting fund ($10,000), world multipliers and shop prices as above.
- The retake fee applies to level tests only (not boss rounds), and never blocks a retake.
- Running costs are 2% per missed day, charged on the next open, and a streak freeze also skips that day's charge.
- Trade-call hints at 0:30 and 1:00; test nudges at 0:45.
- Each award once only; calls give money once, then practice.
- Order inside a level: lessons, then trade calls and the test.
- Lab notebook is the free starting look; the other three are bought. At $100,000 the first look is in reach around the World 1 boss, so it works as the reward for clearing World 1.
- Streak counts any lesson, test attempt or trade call; daily goal is 2 lessons; at most 2 streak freezes held.
- Sound off by default.
- World 5's single chapter gets a boss round covering the whole book.
- Boss rounds open after all the world's level tests; clearing one opens the next world for earning.
- The clock keeps running in the background and across reloads.
- Alpha Lab's stations are removed from the copy; only its simulators are kept.

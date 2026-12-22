# AlphaLearn

AlphaLearn is a game that teaches the ideas in *Finding Alphas*. You play through worlds and levels: short lessons, puzzles, trade calls, level tests and a boss round, with a pretend fund that grows and shrinks as you go. It is built for phones, can be installed, and works offline after the first visit.

Play it at https://alpha-learning-six.vercel.app/

World 1 (chapters 1 to 3 and its boss round) is playable. Worlds 2 to 5 show as coming soon.

The money is pretend and the data in every exercise is made up. Progress stays in your browser; nothing is sent anywhere.

## Rules

### Levels

Each level is one chapter. Its notes and lessons are always open. Its trade calls and level test open when its lessons are done and the level can earn.

The first level can earn from the start. Each later level can earn once you pass the test before it. A new world can earn once you clear the previous world's boss. A lesson you finish too early pays nothing; play it again after the level opens for earning to get paid.

### Money

You start with $10,000. Amounts below are for World 1; in World 2 they are doubled, in World 3 tripled, and so on.

| What | Money |
| --- | --- |
| Finish a lesson | +$1,000 |
| A lesson with an ordering or matching puzzle | +$1,500 more |
| Pass a level test | +$6,000 |
| Clear a boss round | +$75,000 |
| Right trade call | +$4,000 |

Each reward is paid once. Your fund never goes below $0.

There are three ways to lose money:

1. A wrong trade call costs $2,500.
2. Retaking a level test you have not passed yet costs $1,000.
3. Each day you miss costs 2% of your fund. It is charged the next time you open the app, one day at a time. Days before you first played are never charged.

The loss amounts for calls and retakes grow with the world number too.

### Trade calls

You see the facts and answer "profit or loss". Only your first answer moves money. After that you can practise with new numbers, with no money either way.

### Timer and hints

The timer counts up and never runs out. On a trade call, a hint opens after 30 seconds and a second after 60. A right call then pays 75% or 50%. In a test, after 45 seconds on a question you are told which lesson it comes from.

### Tests and boss rounds

- A level test asks 5 questions; get 4 right to pass. The first try is free.
- A boss round asks 10 questions; get 8 right to clear it. It opens when you have passed every level test in the world. Retakes are free.
- A retake draws new questions where it can. Once you have passed a level test, every later attempt is practice: it is free and pays nothing.

### Streak and freezes

A day counts when you finish a lesson, finish a test or boss round, or answer a trade call. Your streak is the number of days in a row. A streak freeze covers one missed day: it is used automatically, the streak survives and that day is not charged. You can hold two.

The daily goal is two lessons.

### Shop

Prices are the same in every world.

| Item | Price |
| --- | --- |
| Streak freeze | $20,000 |
| Test hint: crosses out up to two wrong answers on one question, once per attempt | $15,000 |
| A new look (Signal scope, Market page or Sticker album) | $100,000 each |

Lab notebook is the free look you start with. Sound is off until you turn it on in Settings.

## Run it

```
npm install
npm run dev
```

## Test it

```
npm test -- --run
npm run e2e
```

`npm run e2e` builds the app, serves it on port 4173 and runs the Playwright phone and offline tests. To use a system Chrome instead of Playwright's download, set `PLAYWRIGHT_CHROME` to its path, for example `PLAYWRIGHT_CHROME=/usr/bin/google-chrome npm run e2e`.

`npm run build` writes the site to `dist/`. `vercel.json` holds the settings for hosting it on Vercel.

## Add a chapter

1. Write `src/content/worlds/<world>/ch<chapter>.js`. Copy the shape of `src/content/worlds/1/ch1.js`: `id` (`w<world>-ch<chapter>`), `world`, `chapter`, `title`, `book: { chapter, page }`, `lessons`, `bank` and `calls`.
2. Register it in `src/content/worlds/index.js`: import it and add it to `LEVELS` in play order.
3. If it is the first chapter of a new world, set that world to `available: true`, write its boss file (see `1/boss.js`) and add it to `BOSSES`.
4. Update the lists of levels and open worlds that `src/content/content.test.js` expects. Tests elsewhere that expect a world to say "Coming soon" need the same change.
5. Run the book check locally. Make the world's digest file from your own copy of the book with `node scripts/book-digests.mjs <book.pdf> <first page> <last page> src/content/book/world<world>.json "World <world>"`, using the PDF pages of that world's chapters (World 1 is pages 21 to 36). It needs `pdftotext` (poppler-utils). `src/content/book/` is git-ignored, so the digests never reach the repo.
6. Run `npx vitest run src/content`. With the digest files present, it fails if any 8 words in a row of the content match the book; without them, that one check is skipped.

The validator in `src/content/validate.js` checks that:

- a level has 3 or 4 lessons, each with a title, notes of at most 150 words, an example, a line to remember and at least one activity;
- an activity is a multiple-choice question, an ordering puzzle, a matching puzzle or a simulator task, and each level has at least one ordering or matching puzzle;
- a question has 3 to 5 different options, one right answer and an explanation, and names a real lesson;
- a level bank has at least 15 questions and a boss bank at least 30, with no repeated ids;
- answer length gives nothing away: the right option may not be the longest (or second longest, or shortest, and so on) in more than 40% of a bank, or of a level's lesson questions;
- a level has 1 or 2 trade calls, each with a setup, a question and two hints, and every set of numbers it generates has a definite answer.

Write notes and questions in your own words, and check the page number you cite against the book.

## The book

*Finding Alphas* is cited by chapter and page only. The book, its text and the digests of its 8-word runs are not included in the repo: the book check runs locally (see "Add a chapter").

## License

MIT. Author: Sk Izaz Ahmed.

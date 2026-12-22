# AlphaLearn

AlphaLearn is a game that teaches the ideas in *Finding Alphas*. You play through worlds and levels: short lessons, puzzles, trade calls, level tests and a boss round, with a pretend fund that grows and shrinks as you go. It is built for phones, can be installed, and works offline after the first visit.

Play it at https://alpha-learning-six.vercel.app/

World 1 (chapters 1 to 3 and its boss round) is playable. Worlds 2 to 5 show as coming soon.

The money is pretend and the data in every exercise is made up. Out of the box, progress stays in your browser and nothing is sent anywhere. If you turn on accounts (see "Turning on accounts"), players sign in with Google, their progress is kept on every device they use, and the admins you name can see each player's name, email and progress.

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

`npm run e2e` builds the app twice and runs the Playwright tests. The normal build is served on port 4173 for the phone and offline tests. A second build, made with `VITE_FAKE_AUTH=1` into `dist-fake/`, is served on port 4174 for the account test: it swaps the real backend for a stand-in that keeps everything in the browser, so signing in, saving, signing out and signing back in can be tested without Supabase. To use a system Chrome instead of Playwright's download, set `PLAYWRIGHT_CHROME` to its path, for example `PLAYWRIGHT_CHROME=/usr/bin/google-chrome npm run e2e`.

`npm run build` writes the site to `dist/`. `vercel.json` holds the settings for hosting it on Vercel.

You need Node.js 22 or newer (`package.json` says so under `engines`).

## Turning on accounts

Until you do this, the game works as before: no sign-in, and progress stays in each browser. Once the two settings in step 7 are in place, everyone has to sign in with Google to play. Anyone with a Google account can sign in. Set aside about half an hour.

### 1. Make a Supabase project

1. Sign up at https://supabase.com and click **New project**. Pick a name, a strong database password (keep it in your password manager) and the region nearest to your players.
2. When it is ready, open **Project Settings → API** (it may be called **API Keys** or **Data API**). Note down the **Project URL** (it looks like `https://abcd1234.supabase.co`) and the **anon public** key. You need both in step 7.

### 2. Set up the database

1. In Supabase, open the **SQL Editor** and click **New query**.
2. Open `supabase/migrations/0001_accounts.sql` from this repo, copy all of it, paste it in and click **Run**. It should say "Success".

This makes the tables for players, progress, days played and admins, and locks them down so each player can only read their own data.

### 3. Make a Google sign-in client

1. Go to https://console.cloud.google.com and create a project (any name, for example "AlphaLearn").
2. Open **APIs & Services → OAuth consent screen** (newer screens call it **Google Auth Platform**). Choose **External**, fill in the app name, your email as the support and developer contact, and save. You only need the basic scopes: `email`, `profile` and `openid`.
3. Under **Audience** (or **Publishing status**), click **Publish app** so it is **In production**. If you leave it in "Testing", only the test users you list can sign in.
4. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**. Choose **Web application**.
5. Under **Authorised JavaScript origins**, add your game's address, for example `https://alpha-learning-six.vercel.app`.
6. Under **Authorised redirect URIs**, add your Supabase callback address: your Project URL followed by `/auth/v1/callback`, for example `https://abcd1234.supabase.co/auth/v1/callback`. Supabase also shows this exact address on its Google provider page.
7. Click **Create** and copy the **Client ID** and **Client secret**.

### 4. Turn on Google in Supabase

1. In Supabase, open **Authentication → Providers** (or **Sign In / Providers**) and open **Google**.
2. Switch it on, paste the Client ID and Client secret, and save.
3. Switch off the **Email** provider, so Google is the only way in.

The Client secret lives only in Supabase. It never goes in the repo or in Vercel.

### 5. Tell Supabase where the game lives

Open **Authentication → URL Configuration**:

- **Site URL**: your game's address, for example `https://alpha-learning-six.vercel.app`.
- **Redirect URLs**: add the same address. To sign in while running the game on your own computer, also add `http://localhost:5173`.

### 6. Choose the admins

Admins can open the `/admin` page (there is a link to it in Settings) to see every player's progress and how many people played each day. In the SQL Editor, run one line per admin, with their Google email in lower case:

```sql
insert into admins values ('you@gmail.com');
insert into admins values ('friend@gmail.com');
```

To remove someone later: `delete from admins where email = 'friend@gmail.com';`

### 7. Add the settings to Vercel and redeploy

1. In Vercel, open your project, then **Settings → Environment Variables**. Add two variables for Production (and Preview if you use it):
   - `VITE_SUPABASE_URL`: the Project URL from step 1.
   - `VITE_SUPABASE_ANON_KEY`: the anon public key from step 1.
2. Open **Settings → Build and Deployment** (or **General**) and set **Node.js Version** to **22.x** or newer. The Supabase library needs Node 22.
3. Open **Deployments**, click the three dots on the latest one and choose **Redeploy**. The settings are only picked up by a new build.

To try accounts on your own computer, put the same two lines in a file called `.env.local` in the project folder (it is git-ignored) and run `npm run dev`.

### 8. Check that the data is locked down

In the SQL Editor, open a new query, paste all of `supabase/tests/policies.sql` and click **Run**. It makes two pretend players, tries to read and change each other's data and the admin view, and then undoes everything. If it finishes without an error, every check passed. If a check fails, it stops with an error that starts with `FAIL:` and says what went wrong.

Then open the game, sign in, finish a lesson, and check that Settings says "Saved".

### About the keys

The anon key is meant to be public: it is built into the game's code that every player downloads, and the database rules from step 2 decide what it can do. The **service role** key (also on the API page) skips all of those rules. Never put the service role key in Vercel, in `.env.local` or anywhere in the repo, and never share it.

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

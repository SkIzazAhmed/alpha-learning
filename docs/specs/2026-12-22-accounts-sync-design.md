# AlphaLearn accounts, sync and admin view: design

Date: 2026-12-22. Extends `docs/specs/2026-12-21-alphalearn-design.md` (R1), which it partly reverses: R1 said "no accounts, progress private to each browser".

## Intent

Izaz shares AlphaLearn with batchmates. Today each player's progress lives only in one browser, so it is lost when they switch phone or laptop, and Izaz can't see how anyone is getting on. This adds:

1. **Sign-in with Google, required before playing.** Progress belongs to the account and follows the player to any device.
2. **An admin page** where Izaz and a few people he names see every player's progress and how activity changes over time. The point is to see who is stuck or has stopped, and where, so he can help them. It is not a ranking.

## Goals

- One-tap Google sign-in, open to anyone with a Google account (Izaz's choice). No passwords for anyone to manage.
- Progress syncs across devices with nothing lost and nothing paid twice. This is the same promise the store already makes across two tabs.
- The game keeps working offline once signed in, and syncs when back online.
- Admins see, per player: name, email, levels passed (and the furthest level reached), fund, streak, last active.
- Admins see activity over time: players active per day (last 30 days), and how many players have reached each level, to show where people stop.
- Players can't read anyone else's data, and non-admins can't open the admin page or its data.
- Players are told on the sign-in screen that admins can see their name, email and progress.

## Non-goals

- Leaderboards, or players seeing each other. The admin page is for admins only.
- Server-checked scores. The game runs in the browser, so a determined player could edit what their browser sends. Admin numbers are what each player's game reports. This is fine for a friends' learning game; see "Keeping it honest" below.
- Question-level stats (which questions people get wrong). Not chosen for now.
- Email/password or other sign-in methods.
- Editing content from the admin page.

## Anti-goals

- Any secret key (Supabase service-role key, Google client secret) in the repo or in the app's code. Only the public project URL and public "anon" key ship in the app, as Vercel environment variables.
- Losing someone's existing progress when sign-in is switched on. Progress already in a player's browser moves into their account on first sign-in.
- Leaving one player's progress on a shared computer after they sign out.
- Everything in R1's anti-goals still holds: no book text, no personal alpha IDs, every commit authored and committed as Sk Izaz Ahmed `<233928135+SkIzazAhmed@users.noreply.github.com>` with no co-author lines or other trailers.

## Approaches considered

- **Supabase (chosen by Izaz).** Hosted Postgres with Google sign-in built in, and row-level security (rules inside the database) deciding who reads what. The free tier is enough for a batch. The admin page's counts are plain SQL. Cost: one more service to set up.
- **Firebase.** Similar sign-in and free tier, with offline sync built in. Its document database makes the "activity over time" counts awkward, and its security rules are a separate language.
- **Own API on Vercel plus Postgres.** One place for everything, but the most code, including sign-in security that is easy to get subtly wrong.

## Design

### What the player sees

- Opening the app without a session shows a sign-in screen in the current look. It has a "Continue with Google" button and one plain line: "Admins of this game can see your name, email and progress."
- After sign-in the game is exactly as today. Settings gains the signed-in name, a "Sign out" button, and a small sync status ("Saved", "Saving…", "Offline: will save when you're back online").
- Sign out removes this player's progress from that browser (it stays in their account) and returns to the sign-in screen.
- Admins see an "Admin" link in Settings. Everyone else never sees it, and `/admin` shows "This page is for admins" to them.

### Data (Supabase)

- `progress`: one row per player.
  - Columns: `user_id` (the account id, primary key), `state` (the whole saved state, the same JSON as `alphaLearn.v1` today), `summary` (JSON: levels passed, furthest level, fund, streak, last played day, played days), `version` (an integer bumped on every write), `updated_at`.
  - A player may read and write only their own row.
- `profiles`: `user_id`, `name`, `email`, `created_at`, `last_seen_at`, filled from the Google account on sign-in. A player may read and update only their own.
- `admins`: a list of emails. Izaz edits it in the Supabase dashboard. Nobody can change it from the app.
- `activity`: one row per (player, day played), only ever added to, never wiped by Reset. A player may add rows only for themselves; admins read all. The activity chart is built from this, so a player who resets still shows as active on the days they played.
- A database function `is_admin()` checks the signed-in email against `admins`. Admins may read all `progress` and `profiles` rows, but never write other players' rows.
- The SQL that creates all this lives in the repo as a migration file, so the database can be rebuilt from it.

### Sync

- The store keeps working exactly as now against local storage. It still re-reads, merges and writes on every step, so every rule and test from R1 stays valid. The storage key becomes per account (`alphaLearn.v1:<user id>`), so two people on one computer never mix.
- A sync module sits beside the store:
  - **Pull:** on sign-in, on app start and when the tab regains focus or comes back online, fetch the account's row. Merge it into local with the existing `merge()` (union of ledger entries by id, reset epoch respected).
  - **Push:** after local changes, debounced by about 2 seconds, and when the page is hidden. Write the merged state plus the summary, only if the row's `version` is still the one last seen. If another device wrote in between, pull, merge again and retry (up to 3 times, then wait for the next trigger).
  - Offline: changes stay local and push later. Nothing blocks play.
- **First sign-in on a device that already has guest progress** (the old `alphaLearn.v1` key): merge it into the account, then remove the old key. If two different people played as guests in one browser, the first to sign in gets that progress. This is accepted.
- **Merging two devices' money (my call, extends R1's rule "a played day is never charged"):** a device that was offline may have charged the daily running cost for a day the player actually played on another device. After every merge, any running-cost charge for a day that the merged state records as played is cancelled by a matching refund entry (paid once, by id). The streak is recomputed from the merged played days. Purchase ids get a random per-device part, so two purchases made offline on two devices never collapse into one. This changes no amount a player earns or pays; it only applies R1's rules across devices.
- **First sign-in with guest progress (my call):** if the account has no progress yet, the guest progress becomes the account's. If both have progress, the player is asked once: "Keep your account's progress" or "Use this device's progress". The other is set aside, not merged, so a guest Reset can never wipe the account and two unrelated histories never mix. The old `alphaLearn.v1` key is removed after the choice.
- **Reset (Izaz's choice: keep it, warn first):** Reset now says it will wipe progress on every device signed in to this account, and asks for confirmation. It works through the existing reset epoch, so other devices drop their old progress on their next pull. The `activity` log is kept.
- **Sign out with unsaved changes (my call):** Sign out first tries to save. If it can't (offline), it warns: "Some progress hasn't been saved yet. Signing out now loses it." with "Stay signed in" and "Sign out anyway". Either way, nothing of this player is left in the browser after signing out.
- Summary numbers come from the existing selectors (fund, level status, streak), so the admin page shows the same numbers the player sees.

### Admin page (`/admin`)

- **Players table:** name, email, furthest level, levels passed, fund, streak, last active. Sortable, newest-active first, with a search box.
- **Activity chart:** players active per day over the last 30 days, from the `activity` log, using Recharts as elsewhere in the app.
- **Where people stop:** a bar chart of how many players have passed each level.
- It uses the current look's styles. It is read-only.

### Keeping it honest

Players could in principle edit what their game sends. The admin page is for spotting who needs help, not for grades, so this is accepted (see Non-goals). R1's design-level anti-cheat (fresh questions per attempt, final wrong calls, retake fees) is unchanged.

### Setup Izaz does himself (step-by-step guide in the README)

1. Create a free Supabase project and run the migration SQL in its SQL editor.
2. Create a Google OAuth client in Google Cloud, paste its id and secret into Supabase's Google provider (the secret stays in Supabase), and add the site URLs to the allowed redirect lists.
3. Add his email (and his chosen admins') to `admins`.
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel and redeploy.

Passwords, the Google client secret and the service-role key stay in Izaz's own Supabase and Google accounts; they never go into the repo, the app or a chat.

## Testing

- The sync module talks to Supabase through a small interface (pull, push with version). Tests use an in-memory fake to check: merge on pull, running-cost charges cancelled for days played on another device, offline purchases on two devices both kept, the guest-import choice, Reset reaching other devices, version-conflict retry, offline queueing, guest migration, sign-out clearing, and two "devices" converging to the same fund with nothing paid twice.
- The database rules get a SQL test script, run against the Supabase project, checking that a player can't read another's row and a non-admin can't read anyone else's.
- The existing 497 tests and Playwright keep passing. Playwright runs against the fake, signed in.

## Left to the builder

- Library: `@supabase/supabase-js`.
- Exact debounce and retry timings, the copy of the status lines, and the table layout within the current look.
- How the summary handles a level's test versus boss for "furthest level".

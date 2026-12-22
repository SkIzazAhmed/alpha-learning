# AlphaLearn accounts, sync and admin view: implementation plan

> Work through the tasks in order. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Google sign-in (required when the backend is configured), progress synced across devices through Supabase, and a read-only `/admin` page for listed admins.

**Architecture:** The R1 store keeps working against local storage, now under a per-account key. A sync engine beside it pulls the account's row, merges it with R1's `merge()` plus a new `reconcile()` step, and pushes back with a version check. All network access goes through one `remote` interface with a Supabase adapter and an in-memory fake. When no Supabase settings are present, the app behaves exactly as R1 (no sign-in), so local development, the existing tests and the current deployment keep working until Izaz sets the backend up.

**Tech Stack:** React 18, Vite 5, Vitest + RTL, Playwright, `@supabase/supabase-js` v2, Supabase Postgres (SQL migration, RLS, RPC functions), Recharts.

**Spec:** `docs/specs/2026-12-22-accounts-sync-design.md` (extends `docs/specs/2026-12-21-alphalearn-design.md`).

## Global Constraints

- Every commit is authored and committed as `Sk Izaz Ahmed <233928135+SkIzazAhmed@users.noreply.github.com>`. No `Co-Authored-By` or any other trailer. No assistant or tool names appear in code, comments, docs or commit messages.
- No secret in the repo or bundle. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are read by the app (via `import.meta.env`). Never the service-role key or Google client secret.
- No book text, no PDF, no personal alpha IDs. `src/content/book/` stays gitignored.
- With neither env var set, the app is R1 exactly: no sign-in screen, storage key `alphaLearn.v1`, all 497 existing tests and both Playwright specs pass unchanged.
- Signed in, the storage key is `alphaLearn.v1:<user id>`. The old guest key `alphaLearn.v1` is removed only after the guest-import step.
- Sign-in screen line, exact copy: "Admins of this game can see your name, email and progress."
- Sign-out warning, exact copy: "Some progress hasn't been saved yet. Signing out now loses it." Buttons: "Stay signed in", "Sign out anyway".
- Guest-import choice buttons, exact copy: "Keep your account's progress", "Use this device's progress".
- Reset warning (signed in), exact copy of the description: "Your fund goes back to the start and every lesson, call and test is cleared on every device signed in to this account. Your looks and settings stay. This cannot be undone."
- Sync status, exact copy: "Saved", "Saving…", "Offline: will save when you're back online".
- Admin denial, exact copy: "This page is for admins."
- No amount a player earns or pays changes. Reconciling only applies R1's rules ("a played day is never charged") across devices.
- Push debounce 2000 ms; at most 3 conflict retries per push.
- The fake remote is only bundled when `VITE_FAKE_AUTH=1` (used by the Playwright build); production builds never contain it.

## Review Focus

1. A device that was offline for days and charged running costs for days played elsewhere: after sync the fund must equal what one device playing every day would have, within the floor-at-$0 rule. (Task 1 tests.)
2. Two devices both buy a freeze while offline: after sync both purchases exist and inventory shows 2. (Task 1 test.)
3. A guest who pressed Reset once signs in to an account with progress: account progress must not be wiped unless the player picks "Use this device's progress". (Task 4 test.)
4. Push conflict storm (other device writes between every pull and push): no loss, gives up after 3 retries and succeeds on the next trigger. (Task 4 test.)
5. A player who is not an admin calls the admin RPCs directly: they must get an error, not data. (Task 7 SQL test.)

---

### Task 1: Reconcile merged copies and make purchase ids unique

**Files:**
- Create: `src/progress/reconcile.js`, `src/progress/reconcile.test.js`
- Modify: `src/progress/store.js` (buy id), `src/progress/store.test.js`

**Interfaces:**
- Produces: `reconcile(state, today: 'YYYY-MM-DD') -> state` (returns the same object when nothing changes); `buy` ids become `` `buy:${item}:${seq}:${tag}` `` where `tag` is 6 random base-36 chars from `createStore(storage, { now, random = Math.random })`.

- [ ] **Step 1: Write failing tests** in `reconcile.test.js`:
  - `cancels a running-cost charge for a day that was played`: state with ledger entry `{ id: 'run:2026-12-10', kind: 'run', amount: -200, seq: 5 }` and `days.played['2026-12-10']`; after `reconcile` the ledger also holds `{ id: 'refund:run:2026-12-10', kind: 'refund', amount: 200, seq: 5.5 }`, and running `reconcile` again adds nothing (same object returned).
  - `leaves charges for days not played`.
  - `recomputes the streak across both devices' play days`: played `12-08`, `12-09`, `12-10` (each from a different copy, merged), stale `streak: 1`, `lastPlayed: '2026-12-10'` → `streak: 3`, `coveredThrough: '2026-12-10'`.
  - `counts frozen days as bridges but not as streak days`: played `12-08`, freeze use `use:freeze:2026-12-09`, played `12-10` → `streak: 2`.
  - `ignores played days after today` (clock-skew leftovers do not extend the streak).
  - In `store.test.js`: `two offline purchases of a freeze on two copies both survive merge` — two stores on separate storages, each buys `freeze` from the same starting state with the same seq, `merge` the two states, `inventory(...).freezes === 2`.
- [ ] **Step 2: Run** `npx vitest run src/progress/reconcile.test.js src/progress/store.test.js` → the new tests fail.
- [ ] **Step 3: Implement.** Refund seq is the charge's seq + 0.5 so it applies right after the charge. Streak: walk back from the latest played day ≤ today over days that are played or frozen, counting played days; set `lastPlayed` to that day if later, `coveredThrough` to the later of the existing value and the last frozen day contiguous after it (≤ yesterday), and `playStreak` to the same count. Keep the R1 fields' shape. Add the random tag to buy ids (inventory counts by prefix, so selectors need no change).
- [ ] **Step 4: Run** the full suite `npx vitest run` → all pass (497 + new).
- [ ] **Step 5: Commit** "Reconcile synced copies and keep both offline purchases".

### Task 2: Remote interface, fake and Supabase adapter

**Files:**
- Create: `src/sync/config.js`, `src/sync/fakeRemote.js`, `src/sync/fakeRemote.test.js`, `src/sync/supabaseRemote.js`, `src/sync/supabaseRemote.test.js`
- Modify: `package.json` (add `@supabase/supabase-js`)

**Interfaces:**
- Produces `config.js`: `syncConfig() -> { mode: 'off' } | { mode: 'supabase', url, anonKey } | { mode: 'fake' }` (`fake` when `import.meta.env.VITE_FAKE_AUTH === '1'`; `supabase` when both env vars are non-empty; else `off`).
- Produces the remote interface (both implementations):
  - `getUser() -> Promise<{ id, name, email } | null>`
  - `onUserChange(fn) -> unsubscribe`
  - `signIn() -> Promise<void>` (Google OAuth redirect back to `window.location.origin`)
  - `signOut() -> Promise<void>`
  - `pull() -> Promise<{ state, version } | null>` (null when the account has no row)
  - `push({ state, summary, expected }) -> Promise<{ ok: true, version } | { ok: false, conflict: true }>`
  - `logDays(days: string[]) -> Promise<void>` (idempotent)
  - `touch() -> Promise<void>` (sets `last_seen_at`)
  - `isAdmin() -> Promise<boolean>`
  - `adminPlayers() -> Promise<Array<{ user_id, name, email, last_seen_at, summary }>>`
  - `adminActivity(days: number) -> Promise<Array<{ day, players }>>`
  - Network failures reject with an `Error` whose `offline === true`.
- `createFakeRemote({ user, admins = [], rows = {} })` also exposes `_rows`, `_activity`, `_setOffline(bool)`, `_writeBehind(state)` (simulates another device writing) for tests.

- [ ] **Step 1: Write failing tests**: fake — push with `expected: 0` creates version 1; push with a stale `expected` returns conflict; `_setOffline(true)` makes every call reject with `offline`; `logDays` twice stores each day once; non-admin `adminPlayers()` rejects. Supabase adapter — with a hand-made mock client, `push` calls `rpc('push_progress', { p_state, p_summary, p_expected })` and maps a `null` result to conflict; `pull` reads `progress` by `user_id`; `adminPlayers` calls `rpc('admin_players')`; a `TypeError: Failed to fetch` maps to `offline`.
- [ ] **Step 2: Run** them → fail.
- [ ] **Step 3: Implement.** The adapter takes an injected client (`createSupabaseRemote(client)`); `config.js` builds the real client lazily with `createClient(url, anonKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } })`. Load the fake through `import.meta.env.VITE_FAKE_AUTH === '1' ? await import('./fakeRemote.js') : null` so it is tree-shaken from normal builds.
- [ ] **Step 4: Run** tests → pass; `npm run build` and `grep -L fakeRemote dist/assets/*.js` confirms the fake is absent.
- [ ] **Step 5: Commit** "Add the sync remote with a Supabase adapter and a test fake".

### Task 3: Player summary

**Files:**
- Create: `src/sync/summary.js`, `src/sync/summary.test.js`

**Interfaces:**
- Produces `summaryOf(state, today) -> { fund, streak, levelsPassed: string[], furthest: string | null, lastPlayed: string | null, playedDays: string[] }`. `fund` from `fund(state)`; `levelsPassed` = level ids whose test passed, in content order; `furthest` = the last level in content order that is passed, else the first level the player has any lesson done in, else null; world boss cleared adds `'boss:<world>'` to `levelsPassed` after that world's levels; `playedDays` sorted keys of `days.played` ≤ today.

- [ ] **Step 1: Tests** for a fresh state (fund 10000, nothing passed, `furthest: null`), a state with level 1 passed and a level 2 lesson started (`furthest` = level 1's id, since a passed level wins), a state with only a level 1 lesson done (`furthest` = level 1's id), a boss cleared, and played days after today excluded.
- [ ] **Step 2–4:** fail, implement with the existing selectors and `LEVELS`, pass.
- [ ] **Step 5: Commit** "Summarise a player's progress for the admin view".

### Task 4: Sync engine

**Files:**
- Create: `src/sync/engine.js`, `src/sync/engine.test.js`
- Modify: `src/progress/store.js` (key option, `absorb`, `flushable`), `src/progress/state.js` (export `STORAGE_KEY` base unchanged)

**Interfaces:**
- Consumes: `reconcile` (Task 1), remote interface (Task 2), `summaryOf` (Task 3), `merge`, `parseSaved`.
- Store changes: `createStore(storage, { now, random, key = STORAGE_KEY })`; new `store.absorb(other: state)` = `run(s => [reconcile(merge(other, s), today())])`, and every `run` also applies `reconcile` after merging disk. `store.reset()` unchanged (the reset epoch reaches other devices through `merge`).
- Produces `createSync({ store, remote, storage, user, now, setTimer = setTimeout, clearTimer = clearTimeout }) -> { start(): Promise<void>, stop(), status(): 'saved' | 'saving' | 'offline', onStatus(fn) -> unsubscribe, flush(): Promise<boolean>, guestChoice(): null | { resolve(which: 'account' | 'device') } , onGuestChoice(fn) }`.
- Behaviour:
  - `start`: if the guest key `alphaLearn.v1` holds usable progress (any ledger entry or lesson): pull; if the account has no row or its state has no progress, absorb the guest state and push; otherwise publish a guest choice and wait for `resolve`. `'account'` → use pulled state; `'device'` → push the guest state as the account's, keeping the account's `looks` merged in, with `resetAt` set to `max(both) + 1` so other devices drop the old account copy. Then remove the guest key. Without guest progress: pull and absorb. Only after this first pull (or an offline error) does it call `store.settle()`.
  - Pull also runs on `focus`, `online` and `visibilitychange` to visible.
  - Push: subscribe to the store; debounce 2000 ms; also push immediately on `visibilitychange` to hidden. Push sends `store.get()`, `summaryOf`, `expected` = last seen version; on conflict pull, absorb, retry, at most 3 times. After a successful push, `logDays` for played days not yet logged and `touch()`.
  - Status: `saving` while a change is unpushed and online; `offline` after an offline error until a push succeeds; else `saved`.
  - `flush()` cancels the debounce, pushes now, resolves `true` on success, `false` if offline or still conflicting.

- [ ] **Step 1: Failing tests** (fake remote, fake timers, two stores with separate storages = two devices):
  - pull on start absorbs the remote state; settle runs after the pull, so a remote play day is not charged.
  - a change pushes once after 2000 ms; three quick changes push once.
  - conflict: `_writeBehind` before each push twice, the third push succeeds and the row holds both devices' ledger entries.
  - conflict on all 4 attempts: status stays `saving`, the next change succeeds.
  - offline: change while offline → status `offline`, nothing lost; `_setOffline(false)` + `online` event → pushed, status `saved`.
  - two devices converge: device A completes a lesson, device B buys a hint, both sync → identical `fund` and inventory on both, the lesson paid once.
  - guest import, empty account → guest progress becomes the account's, guest key removed.
  - guest import, account has progress, guest had pressed Reset → `guestChoice()` is published; resolving `'account'` keeps the account's fund and removes the guest key; resolving `'device'` makes the device's state the account's and device B's next pull drops its old copy.
  - reset on device A reaches device B on its next pull.
  - `logDays` called once per day.
- [ ] **Step 2: Run** → fail. **Step 3: Implement.** **Step 4:** full suite passes.
- [ ] **Step 5: Commit** "Sync progress between devices".

### Task 5: Sign-in gate, guest choice and Settings

**Files:**
- Create: `src/sync/AccountProvider.jsx`, `src/sync/AccountProvider.test.jsx`, `src/routes/SignIn.jsx`, `src/routes/SignIn.test.jsx`, `src/sync/GuestChoice.jsx`
- Modify: `src/App.jsx`, `src/progress/StoreProvider.jsx` (accept `storageKey`; skip its own mount `settle` when told the sync engine settles), `src/routes/Settings.jsx`, `src/routes/Settings` tests if present

**Interfaces:**
- Produces `AccountProvider({ remote, children })` and `useAccount() -> { mode: 'off' | 'on', user, loading, signIn, signOut(force?: boolean) -> Promise<'done' | 'unsaved'>, status, isAdmin }`. With `mode: 'off'` (no config) it renders children inside the R1 `StoreProvider` exactly as today.
- `App({ storage, now, remote })`: `remote` defaults from `syncConfig()`; tests pass a fake or nothing.

- [ ] **Step 1: Failing tests:**
  - no config: Home renders as before (one existing App test is enough to prove it).
  - configured, signed out: the sign-in screen shows the "Continue with Google" button and the exact privacy line; clicking calls `remote.signIn`.
  - signed in: Home renders; Settings shows the user's name, "Sign out", the sync status text, and an "Admin" link only when `isAdmin` is true.
  - Settings' progress line reads "Progress is saved to your account." when signed in (and the R1 line when off); the reset dialog uses the exact signed-in description.
  - sign out while offline with an unsaved change shows the exact warning; "Stay signed in" keeps the session; "Sign out anyway" signs out and the per-account key is gone from storage.
  - sign out online: flushes, signs out, removes the per-account key.
  - guest choice dialog shows the two exact buttons and resolves the engine's choice.
- [ ] **Step 2–4:** fail, implement, full suite passes. The sign-in screen uses the current look's `Shell` (notebook when nothing is saved).
- [ ] **Step 5: Commit** "Require Google sign-in when the backend is set up".

### Task 6: Admin page

**Files:**
- Create: `src/routes/Admin.jsx`, `src/routes/Admin.test.jsx`
- Modify: `src/App.jsx` (route `/admin`)

**Interfaces:**
- Consumes `useAccount().isAdmin`, `remote.adminPlayers()`, `remote.adminActivity(30)`, `LEVELS` for level names.

- [ ] **Step 1: Failing tests** with the fake: a non-admin sees exactly "This page is for admins."; an admin sees a table with columns Name, Email, Furthest level, Levels passed, Fund, Streak, Last active, sorted by last active (newest first); the search box filters by name or email; the activity chart gets 30 points (days with no rows are 0); "Where people stop" gets one bar per level with the count of players who passed it; an offline error shows "Couldn't load players. Check your connection and try again." with a "Try again" button.
- [ ] **Step 2–4:** fail, implement inside the current look's `Shell` with Recharts (as the labs use it), pass.
- [ ] **Step 5: Commit** "Add the admin page".

### Task 7: Database migration, policy tests, setup guide and end-to-end

**Files:**
- Create: `supabase/migrations/0001_accounts.sql`, `supabase/tests/policies.sql`, `e2e/account.spec.js`
- Modify: `README.md`, `docs/specs/2026-12-21-alphalearn-design.md` (non-goals line points to the new design), `playwright.config.js` (second web server/project built with `VITE_FAKE_AUTH=1` on port 4174)

**Interfaces:**
- SQL objects, names exact:
  - `public.profiles(user_id uuid pk references auth.users on delete cascade, name text, email text, created_at timestamptz default now(), last_seen_at timestamptz)`; trigger `on_auth_user_created` on `auth.users` insert fills it from `raw_user_meta_data->>'full_name'` and `email`. Players may `select` their own row; only `last_seen_at` is updatable by them (column grant), own row only.
  - `public.progress(user_id uuid pk references auth.users on delete cascade, state jsonb not null, summary jsonb not null, version int not null, updated_at timestamptz default now())`; players `select` own row; no direct insert/update policies.
  - `public.push_progress(p_state jsonb, p_summary jsonb, p_expected int) returns int` (security definer, `auth.uid()` only): inserts version 1 when no row and `p_expected = 0`, updates and returns `version + 1` when `version = p_expected`, else returns null.
  - `public.activity(user_id uuid references auth.users on delete cascade, day date, primary key (user_id, day))`; players may insert their own rows only; no update/delete for anyone through the API.
  - `public.admins(email text primary key)`; no API access at all.
  - `public.is_admin() returns boolean` (security definer): lower(`auth.jwt()->>'email'`) in admins.
  - `public.admin_players()` and `public.admin_activity(p_days int)` (security definer): raise `'not an admin'` unless `is_admin()`.
  - RLS enabled on every table.
- [ ] **Step 1:** Write `policies.sql`: runs as two fake users via `set local role authenticated` and `set local request.jwt.claims`, inside a transaction that rolls back, and asserts (with `do $$ … raise exception …`) that user B cannot select A's progress, cannot call `push_progress` for A, cannot read `admins`, and that `admin_players()` raises for a non-admin and returns rows for an admin.
- [ ] **Step 2:** Write the migration. The policy script can't run here (no database); its header says how to run it in the Supabase SQL editor.
- [ ] **Step 3:** `e2e/account.spec.js` (fake build): sign in, complete one lesson, see "Saved" in Settings, sign out, sign back in, the fund is still there. Existing specs keep running against the normal build.
- [ ] **Step 4:** README "Turning on accounts" section: create the Supabase project; run the migration in the SQL editor; create the Google OAuth client (consent screen, web client, authorised redirect URI = the Supabase callback URL); paste id and secret in Supabase → Authentication → Providers → Google; set Site URL and redirect URLs to the Vercel address; insert admin emails (`insert into admins values ('…')`); set the two `VITE_` variables in Vercel and redeploy; run `policies.sql` once to check. State plainly that the anon key is public by design and the service-role key must never go into Vercel or the repo.
- [ ] **Step 5:** `npx vitest run`, `npm run build`, `npm run e2e` all pass. Commit "Add the database setup, policy checks and setup guide".

## Execution

Task by task, each reviewed before the next starts. Task 4 carries the most risk.

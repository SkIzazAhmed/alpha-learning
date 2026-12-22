// Keeps a signed-in player's progress store in step with their account row: pulls and merges
// the account's copy, pushes local changes (debounced, version-checked), logs played days.
import { STORAGE_KEY, parseSaved } from '@/progress/state.js'
import { summaryOf } from './summary.js'

export const GUEST_KEY = STORAGE_KEY
export const DEBOUNCE_MS = 2000
export const MAX_RETRIES = 3
export const MAX_WAIT_MS = 10000
// After an error that is not offline, the next try waits 2 s, then 4 s, 8 s… up to 60 s.
export const RETRY_MS = 2000
export const MAX_RETRY_MS = 60000

// JSON with object keys sorted, so two equal states compare equal whatever their key order.
export function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .filter((k) => value[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stable(value[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

// Remote data is never trusted: it goes through the same cleaning as local storage.
const clean = (state) => (state == null ? null : parseSaved(JSON.stringify(state)))
const hasProgress = (state) => !!state && (state.ledger.length > 0 || Object.keys(state.lessons).length > 0)
const isOffline = (err) => err?.offline === true

// Days come from the store's own clock, so a `now` option is accepted but not needed.
export function createSync({
  store,
  remote,
  storage,
  user,
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  win = typeof window !== 'undefined' ? window : null,
  doc = typeof document !== 'undefined' ? document : null,
}) {
  const loggedKey = `alphaLearn.sync:${user.id}`
  let version = null // the row version last seen; null until the first pull
  let synced = null // stable JSON of the copy the account is known to hold
  let pulled = false // the first pull has succeeded (guest progress handled)
  let ready = false // start has finished: changes may be pushed
  let started = false
  let stopped = false
  let offline = false
  let timer = null // the trailing debounce
  let maxTimer = null // the longest a change waits, from the first unpushed one
  let retryTimer = null // the next try after an error that was not offline
  let failures = 0 // errors in a row that were not offline; 0 after any success
  let choice = null
  let answer = null // settles the pending guest choice
  let queue = Promise.resolve()
  let current = 'saved'
  let quiet = false // the engine's own merges are not local changes
  const statusListeners = new Set()
  const choiceListeners = new Set()
  const cleanups = []

  const logged = new Set(readLogged())

  function readLogged() {
    try {
      const days = JSON.parse(storage.getItem(loggedKey) ?? '[]')
      return Array.isArray(days) ? days.filter((d) => typeof d === 'string') : []
    } catch {
      return []
    }
  }

  const dirty = () => stable(store.get()) !== synced

  function emit() {
    const next = offline ? 'offline' : dirty() ? 'saving' : 'saved'
    if (next === current) return
    current = next
    statusListeners.forEach((fn) => fn(next))
  }

  // Every remote step runs one at a time, so a pull never interleaves with a push.
  function enqueue(job) {
    const result = queue.then(job)
    queue = result.catch(() => {})
    return result
  }

  function absorb(state) {
    quiet = true
    try {
      store.absorb(state)
    } finally {
      quiet = false
    }
  }

  // Merges the account's copy into the store; returns the cleaned copy (or null for no row).
  function take(row) {
    version = row ? row.version : 0
    const state = clean(row?.state)
    if (state) absorb(state)
    synced = state ? stable(state) : null
    return state
  }

  // Any failed remote step (offline or not) reads as offline. Unknown errors are retried after
  // a wait that doubles with each one in a row; offline ones wait for the next trigger (back
  // online, focus, a change).
  function failed(err) {
    if (stopped) return false
    offline = true
    emit()
    if (!isOffline(err)) {
      failures += 1
      if (dirty()) retryLater()
    }
    return false
  }

  function retryLater() {
    cancel()
    retryTimer = setTimer(fire, Math.min(MAX_RETRY_MS, RETRY_MS * 2 ** (failures - 1)))
  }

  const succeeded = () => {
    failures = 0
  }

  // Running costs are settled after every pull, so a day missed while the page sat is charged
  // when it is shown again (as R1 did), once the account's played days are known. Also when the
  // pull failed: then settling goes by what this device knows.
  function settle() {
    if (!stopped) store.settle()
  }

  // Pulls and merges; false when offline, stopped or the guest choice was cancelled. A pull that
  // leaves nothing unsaved ends offline.
  async function pullNow() {
    if (stopped) return false
    let row
    try {
      row = await remote.pull({ userId: user.id })
    } catch (err) {
      failed(err)
      settle()
      return false
    }
    if (stopped) return false
    if (!pulled) {
      if (!(await firstPull(row))) return false
    } else {
      take(row)
    }
    succeeded()
    settle()
    if (!dirty()) offline = false
    emit()
    return true
  }

  // The first successful pull: a guest's state under the old key is handled here, and the key
  // removed once the result is saved under the account's. False when stop cancelled the choice.
  async function firstPull(row) {
    const ownsGuestKey = store.key !== GUEST_KEY
    const guest = ownsGuestKey ? readGuest() : null
    const account = clean(row?.state)
    if (!hasProgress(guest)) {
      take(row)
    } else if (!hasProgress(account)) {
      take(row)
      adopt(guest, account)
    } else {
      const which = await ask()
      if (which === 'cancel' || stopped) return false
      take(row)
      if (which === 'device') adopt(guest, account)
    }
    if (ownsGuestKey) dropGuest()
    pulled = true
    return true
  }

  function readGuest() {
    try {
      const raw = storage.getItem(GUEST_KEY)
      return raw == null ? null : parseSaved(raw)
    } catch {
      return null
    }
  }

  function dropGuest() {
    try {
      storage.removeItem(GUEST_KEY)
    } catch {
      // nothing to clean up
    }
  }

  // Makes the guest copy the account's: a later reset epoch than any copy, so other devices
  // drop theirs on their next pull; looks bought on the account stay bought.
  function adopt(guest, account) {
    const resetAt = Math.max(guest.resetAt, account?.resetAt ?? 0, store.get().resetAt ?? 0) + 1
    absorb({ ...guest, looks: { ...account?.looks, ...guest.looks }, resetAt })
  }

  // Publishes the guest choice; resolves 'account', 'device', or 'cancel' when stopped first.
  function ask() {
    return new Promise((resolve) => {
      answer = (which) => {
        choice = null
        answer = null
        resolve(which)
      }
      const mine = answer
      choice = {
        resolve(which) {
          if (answer === mine) answer(which === 'device' ? 'device' : 'account')
        },
      }
      choiceListeners.forEach((fn) => fn(choice))
    })
  }

  // Pushes the store's state; on a version conflict pulls, merges and retries (3 times at most).
  async function pushNow() {
    if (stopped) return false
    if (!pulled) {
      const ok = await pullNow()
      if (!ok) return false
    }
    if (!dirty()) {
      offline = false
      emit()
      return true
    }
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      if (stopped) return false
      const state = store.get()
      let res
      try {
        res = await remote.push({ state, summary: summaryOf(state, store.today()), expected: version, userId: user.id })
      } catch (err) {
        return failed(err)
      }
      if (stopped) return false
      if (!res?.ok && !res?.conflict) return failed(new Error('Unexpected push result'))
      if (res.ok) {
        succeeded()
        version = res.version
        synced = stable(state)
        offline = false
        emit()
        await afterPush(state)
        if (dirty()) schedule()
        return true
      }
      // Merged in even after the last try, so the next trigger starts from the newest row.
      if (!(await pullNow())) return false
    }
    emit()
    return false
  }

  // Records the played days not yet logged, and when the player was last seen.
  async function afterPush(state) {
    const today = store.today()
    const days = Object.keys(state.days.played)
      .filter((d) => d <= today && !logged.has(d))
      .sort()
    try {
      if (days.length) {
        let done = days
        try {
          await remote.logDays({ days, userId: user.id })
        } catch (err) {
          if (err?.offline) throw err
          // The server refuses a day outside its window (a clock far ahead or behind): log the
          // days one by one so a single bad day doesn't block the rest.
          done = []
          for (const d of days) {
            if (stopped) return
            try {
              await remote.logDays({ days: [d], userId: user.id })
              done.push(d)
            } catch (one) {
              if (one?.offline) throw one
            }
          }
        }
        // Stopped meanwhile (signed out): the sign-out may already have wiped the record.
        if (stopped) return
        done.forEach((d) => logged.add(d))
        try {
          storage.setItem(loggedKey, JSON.stringify([...logged].sort()))
        } catch {
          // logging again later is harmless
        }
      }
      if (stopped) return
      await remote.touch({ userId: user.id })
    } catch {
      // the push itself succeeded; days not logged now are logged after the next one
    }
  }

  function cancel() {
    if (timer !== null) clearTimer(timer)
    if (maxTimer !== null) clearTimer(maxTimer)
    if (retryTimer !== null) clearTimer(retryTimer)
    timer = null
    maxTimer = null
    retryTimer = null
  }

  function fire() {
    cancel()
    enqueue(pushNow).catch(() => {})
  }

  // A trailing debounce, but no change waits longer than MAX_WAIT_MS after the first unpushed one.
  // A change during the wait after an error does not cut that wait short.
  function schedule() {
    if (stopped || !ready || retryTimer !== null) return
    if (timer !== null) clearTimer(timer)
    timer = setTimer(fire, DEBOUNCE_MS)
    if (maxTimer === null) maxTimer = setTimer(fire, MAX_WAIT_MS)
  }

  const pullThenPush = () =>
    enqueue(async () => {
      if (stopped) return
      if ((await pullNow()) && dirty()) {
        cancel()
        await pushNow()
      }
    }).catch(() => {})

  function listen(target, type, fn) {
    if (!target) return
    target.addEventListener(type, fn)
    cleanups.push(() => target.removeEventListener(type, fn))
  }

  return {
    async start() {
      if (started) return
      started = true
      cleanups.push(
        store.subscribe(() => {
          if (quiet) return
          emit()
          if (dirty()) schedule()
        }),
      )
      listen(win, 'focus', pullThenPush)
      listen(win, 'online', pullThenPush)
      listen(doc, 'visibilitychange', () => {
        if (doc.visibilityState === 'visible') pullThenPush()
        else if (ready) {
          cancel()
          enqueue(pushNow).catch(() => {})
        }
      })
      // pullNow settles running costs once the account's played days are known (or offline).
      await enqueue(pullNow).catch(failed)
      if (stopped) return
      ready = true
      emit()
      if (pulled && dirty()) await enqueue(pushNow).catch(() => {})
    },

    stop() {
      stopped = true
      cancel()
      answer?.('cancel')
      cleanups.splice(0).forEach((fn) => fn())
      statusListeners.clear()
      choiceListeners.clear()
    },

    status: () => current,

    onStatus(fn) {
      statusListeners.add(fn)
      return () => statusListeners.delete(fn)
    },

    // Pushes now; true when the account holds everything, false if offline or still conflicting.
    // Never waits on an unanswered guest choice.
    flush() {
      if (choice || stopped) return Promise.resolve(false)
      cancel()
      return enqueue(pushNow).catch(() => false)
    },

    guestChoice: () => choice,

    onGuestChoice(fn) {
      choiceListeners.add(fn)
      return () => choiceListeners.delete(fn)
    },
  }
}

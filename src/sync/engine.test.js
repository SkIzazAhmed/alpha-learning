import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSync, GUEST_KEY } from './engine.js'
import { createFakeRemote } from './fakeRemote.js'
import { createStore } from '@/progress/store.js'
import { defaultState } from '@/progress/state.js'
import { fund, inventory } from '@/progress/selectors.js'
import { levelById } from '@/content/worlds/index.js'

const user = { id: 'u1', name: 'Asha', email: 'asha@example.com' }
const KEY = 'alphaLearn.v1:u1'
const [A1, A2, A3] = levelById('w1-ch1').lessons.map((l) => l.id)
const GIFT = { id: 'gift:test', kind: 'gift', amount: 500000, seq: 0 }

function memoryStorage() {
  const m = new Map()
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => void m.set(k, String(v)),
    removeItem: (k) => void m.delete(k),
  }
}

// A clock the test moves by hand; starts 2026-12-01 10:00 local time.
function clock() {
  let t = new Date(2026, 11, 1, 10).getTime()
  return { now: () => t, days: (n) => void (t += n * 86400000) }
}

const ids = (state) => state.ledger.map((e) => e.id)
const rowState = (remote) => remote._rows.u1.state
// Lets every pending promise chain run, without moving the clock.
const idle = async () => {
  for (let i = 0; i < 20; i++) await vi.advanceTimersByTimeAsync(0)
}
const wait = async (ms) => {
  await vi.advanceTimersByTimeAsync(ms)
  await idle()
}

// One device: its own storage, store, window and document, sharing the account's remote.
function device(remote, c, storage = memoryStorage()) {
  const store = createStore(storage, { now: c.now, key: KEY })
  const win = new EventTarget()
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const sync = createSync({ store, remote, storage, user, win, doc })
  const fire = (target, type) => target.dispatchEvent(new Event(type))
  return {
    store,
    storage,
    sync,
    focus: () => fire(win, 'focus'),
    online: () => fire(win, 'online'),
    show() {
      doc.visibilityState = 'visible'
      fire(doc, 'visibilitychange')
    },
    hide() {
      doc.visibilityState = 'hidden'
      fire(doc, 'visibilitychange')
    },
  }
}

// An account whose row already holds a gift, so purchases can be afforded.
const giftedRemote = () => createFakeRemote({ user, rows: { u1: { state: { ...defaultState(), ledger: [GIFT] }, summary: null, version: 1 } } })

// A guest's saved progress under the old key, made by playing on a guest store.
function guestStorage(c, play) {
  const storage = memoryStorage()
  play(createStore(storage, { now: c.now }))
  return storage
}

let devices = []
const track = (d) => (devices.push(d), d)

beforeEach(() => {
  vi.useFakeTimers()
  devices = []
})
afterEach(() => {
  devices.forEach((d) => d.sync.stop())
  vi.useRealTimers()
})

describe('pull on start', () => {
  it('absorbs the account and settles after the pull, so a day played elsewhere is not charged', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const sb = memoryStorage()
    let b = device(remote, c, sb)
    await b.sync.start()
    b.store.completeLesson(A1)
    expect(await b.sync.flush()).toBe(true)
    b.sync.stop()

    c.days(1)
    const a = track(device(remote, c))
    await a.sync.start()
    a.store.completeLesson(A2)
    expect(await a.sync.flush()).toBe(true)
    const playedOnA = a.store.today()

    c.days(1)
    b = track(device(remote, c, sb)) // device B opens again a day later
    await b.sync.start()
    expect(b.store.get().lessons[A2]).toBe(true)
    expect(b.store.get().days.settledThrough).toBe(playedOnA)
    expect(ids(b.store.get()).filter((id) => id.startsWith('run:'))).toEqual([])
  })

  it('settles even when the first pull fails offline', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const a = track(device(remote, c))
    await a.sync.start()
    a.store.completeLesson(A1)
    await a.sync.flush()
    a.sync.stop()
    c.days(3)
    remote._setOffline(true)
    const again = track(device(remote, c, a.storage))
    await again.sync.start()
    expect(ids(again.store.get()).some((id) => id.startsWith('run:'))).toBe(true)
    expect(again.sync.status()).toBe('offline')
  })
})

describe('push', () => {
  it('pushes a change once after 2000 ms; three quick changes push once', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const a = track(device(remote, c))
    await a.sync.start()
    const push = vi.spyOn(remote, 'push')
    a.store.completeLesson(A1)
    expect(a.sync.status()).toBe('saving')
    await wait(1999)
    expect(push).not.toHaveBeenCalled()
    await wait(1)
    expect(push).toHaveBeenCalledTimes(1)
    expect(rowState(remote).lessons[A1]).toBe(true)
    expect(remote._rows.u1.summary.fund).toBe(fund(a.store.get()))
    expect(a.sync.status()).toBe('saved')

    a.store.setSound(true)
    await wait(500)
    a.store.setSound(false)
    await wait(500)
    a.store.setSound(true)
    await wait(2000)
    await wait(5000)
    expect(push).toHaveBeenCalledTimes(2)
    expect(rowState(remote).sound).toBe(true)
  })

  it('pushes at once when the page is hidden', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const a = track(device(remote, c))
    await a.sync.start()
    a.store.completeLesson(A1)
    a.hide()
    await idle()
    expect(rowState(remote).lessons[A1]).toBe(true)
  })

  it('on conflict pulls, merges and retries: the third push succeeds and keeps both devices', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const a = track(device(remote, c))
    await a.sync.start()
    const other = createStore(memoryStorage(), { now: c.now })
    other.completeLesson(A2)
    let behind = 2
    const real = remote.push
    const push = vi.fn((args) => {
      if (behind-- > 0) remote._writeBehind(other.get())
      return real(args)
    })
    remote.push = push
    a.store.completeLesson(A1)
    await wait(2000)
    expect(push).toHaveBeenCalledTimes(3)
    expect(ids(rowState(remote))).toEqual(expect.arrayContaining([`lesson:${A1}`, `lesson:${A2}`]))
    expect(a.store.get().lessons).toEqual({ [A1]: true, [A2]: true })
    expect(a.sync.status()).toBe('saved')
  })

  it('gives up after 3 retries, stays saving, and succeeds on the next change', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const a = track(device(remote, c))
    await a.sync.start()
    const other = createStore(memoryStorage(), { now: c.now })
    other.completeLesson(A2)
    let storm = true
    const real = remote.push
    const push = vi.fn((args) => {
      if (storm) remote._writeBehind(other.get())
      return real(args)
    })
    remote.push = push
    a.store.completeLesson(A1)
    await wait(2000)
    expect(push).toHaveBeenCalledTimes(4)
    expect(a.sync.status()).toBe('saving')
    expect(a.store.get().lessons[A1]).toBe(true)

    storm = false
    a.store.setSound(true)
    await wait(2000)
    expect(push).toHaveBeenCalledTimes(5)
    expect(rowState(remote).lessons).toEqual({ [A1]: true, [A2]: true })
    expect(a.sync.status()).toBe('saved')
  })

  it('offline: keeps the change, shows offline, and pushes when back online', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const a = track(device(remote, c))
    await a.sync.start()
    const seen = []
    const off = a.sync.onStatus((s) => seen.push(s))
    remote._setOffline(true)
    a.store.completeLesson(A1)
    await wait(2000)
    expect(a.sync.status()).toBe('offline')
    expect(await a.sync.flush()).toBe(false)
    expect(JSON.parse(a.storage.getItem(KEY)).lessons[A1]).toBe(true)
    expect(rowState(remote).lessons[A1]).toBeUndefined()

    remote._setOffline(false)
    a.online()
    await idle()
    expect(rowState(remote).lessons[A1]).toBe(true)
    expect(a.sync.status()).toBe('saved')
    expect(seen).toEqual(['saving', 'offline', 'saved'])
    off()
  })

  it('flush cancels the wait and pushes now', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const a = track(device(remote, c))
    await a.sync.start()
    const push = vi.spyOn(remote, 'push')
    a.store.completeLesson(A1)
    expect(await a.sync.flush()).toBe(true)
    expect(push).toHaveBeenCalledTimes(1)
    await wait(3000)
    expect(push).toHaveBeenCalledTimes(1)
    expect(await a.sync.flush()).toBe(true)
  })
})

describe('two devices', () => {
  it('converge: same fund and inventory on both, the lesson paid once', async () => {
    const c = clock()
    const remote = giftedRemote()
    const a = track(device(remote, c))
    const b = track(device(remote, c))
    await a.sync.start()
    await b.sync.start()
    a.store.completeLesson(A1)
    expect(b.store.buy('hint')).toBe(true)
    await wait(2000)
    a.focus()
    b.focus()
    await idle()
    a.focus()
    await idle()
    for (const d of [a, b]) {
      expect(ids(d.store.get()).filter((id) => id === `lesson:${A1}`)).toHaveLength(1)
      expect(inventory(d.store.get()).hints).toBe(1)
      expect(d.store.get().lessons[A1]).toBe(true)
    }
    expect(fund(a.store.get())).toBe(fund(b.store.get()))
    const ref = createStore(memoryStorage(), { now: c.now })
    ref.absorb({ ...defaultState(), ledger: [GIFT] })
    ref.completeLesson(A1)
    ref.buy('hint')
    expect(fund(a.store.get())).toBe(fund(ref.get()))
  })

  it('a reset on one device reaches the other on its next pull', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const a = track(device(remote, c))
    const b = track(device(remote, c))
    await a.sync.start()
    a.store.completeLesson(A1)
    await a.sync.flush()
    await b.sync.start()
    expect(b.store.get().lessons[A1]).toBe(true)
    a.store.reset()
    await wait(2000)
    b.show()
    await idle()
    expect(b.store.get().lessons).toEqual({})
    expect(b.store.get().resetAt).toBe(a.store.get().resetAt)
  })

  it('stop removes listeners and timers', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const a = track(device(remote, c))
    await a.sync.start()
    const pull = vi.spyOn(remote, 'pull')
    const push = vi.spyOn(remote, 'push')
    a.store.completeLesson(A1)
    a.sync.stop()
    a.focus()
    a.online()
    a.hide()
    await wait(5000)
    expect(pull).not.toHaveBeenCalled()
    expect(push).not.toHaveBeenCalled()
  })
})

describe('guest progress on first sign-in', () => {
  it('becomes the account progress when the account has none, then the guest key goes', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const storage = guestStorage(c, (g) => g.completeLesson(A1))
    const a = track(device(remote, c, storage))
    await a.sync.start()
    expect(a.store.get().lessons[A1]).toBe(true)
    expect(storage.getItem(GUEST_KEY)).toBeNull()
    expect(rowState(remote).lessons[A1]).toBe(true)
    expect(a.sync.guestChoice()).toBeNull()
  })

  it('takes over an account row that holds no progress, even one reset since', async () => {
    const c = clock()
    const empty = { ...defaultState(), resetAt: c.now() + 5000 }
    const remote = createFakeRemote({ user, rows: { u1: { state: empty, summary: null, version: 3 } } })
    const storage = guestStorage(c, (g) => g.completeLesson(A1))
    const a = track(device(remote, c, storage))
    await a.sync.start()
    expect(a.store.get().lessons[A1]).toBe(true)
    expect(rowState(remote).lessons[A1]).toBe(true)
    expect(storage.getItem(GUEST_KEY)).toBeNull()
  })

  // The account has progress on device D; the guest on device B had pressed Reset.
  async function setup() {
    const c = clock()
    const remote = giftedRemote()
    const d = track(device(remote, c))
    await d.sync.start()
    d.store.completeLesson(A2)
    expect(d.store.buy('look:scope')).toBe(true)
    await d.sync.flush()
    const storage = guestStorage(c, (g) => {
      g.completeLesson(A3)
      g.reset()
      g.completeLesson(A1)
    })
    const b = track(device(remote, c, storage))
    const choices = []
    b.sync.onGuestChoice((choice) => choices.push(choice))
    const started = b.sync.start()
    await idle()
    return { c, remote, d, b, storage, choices, started, accountFund: fund(d.store.get()) }
  }

  it('asks which to keep; "account" keeps the account and removes the guest key', async () => {
    const { b, storage, choices, started, accountFund } = await setup()
    expect(choices).toHaveLength(1)
    expect(b.sync.guestChoice()).toBe(choices[0])
    expect(storage.getItem(GUEST_KEY)).not.toBeNull()
    choices[0].resolve('account')
    await started
    expect(b.sync.guestChoice()).toBeNull()
    expect(b.store.get().lessons).toEqual({ [A2]: true })
    expect(fund(b.store.get())).toBe(accountFund)
    expect(storage.getItem(GUEST_KEY)).toBeNull()
  })

  it('"device" makes the guest progress the account, keeps its looks, and the other device drops its copy', async () => {
    const { remote, d, b, storage, started } = await setup()
    b.sync.guestChoice().resolve('device')
    await started
    expect(b.store.get().lessons).toEqual({ [A1]: true })
    expect(b.store.get().looks.scope).toBe(true)
    expect(storage.getItem(GUEST_KEY)).toBeNull()
    expect(rowState(remote).lessons).toEqual({ [A1]: true })
    d.focus()
    await idle()
    expect(d.store.get().lessons).toEqual({ [A1]: true })
    expect(d.store.get().looks.scope).toBe(true)
  })
})

describe('activity log', () => {
  it('logs each played day once, also across a reload', async () => {
    const c = clock()
    const remote = createFakeRemote({ user })
    const logDays = vi.spyOn(remote, 'logDays')
    const touch = vi.spyOn(remote, 'touch')
    const a = track(device(remote, c))
    await a.sync.start()
    a.store.completeLesson(A1)
    const day1 = a.store.today()
    await a.sync.flush()
    a.store.completeLesson(A2)
    await a.sync.flush()
    c.days(1)
    a.store.completeLesson(A3)
    const day2 = a.store.today()
    await a.sync.flush()
    a.sync.stop()
    const again = track(device(remote, c, a.storage))
    await again.sync.start()
    again.store.setSound(true)
    await again.sync.flush()
    const logged = logDays.mock.calls.flatMap(([days]) => days)
    expect(logged).toEqual([day1, day2])
    expect(remote._activity).toHaveLength(2)
    expect(touch).toHaveBeenCalled()
  })
})

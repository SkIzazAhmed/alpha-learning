import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadRemote, syncConfig } from './config.js'

const env = { VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'anon' }

afterEach(() => vi.unstubAllEnvs())

describe('syncConfig', () => {
  it('is off unless both settings are there', () => {
    expect(syncConfig({})).toEqual({ mode: 'off' })
    expect(syncConfig({ ...env, VITE_SUPABASE_ANON_KEY: '' })).toEqual({ mode: 'off' })
    expect(syncConfig({ ...env, VITE_SUPABASE_URL: '' })).toEqual({ mode: 'off' })
    expect(syncConfig(env)).toEqual({ mode: 'supabase', url: 'https://x.supabase.co', anonKey: 'anon' })
  })

  it('uses the fake when asked, over real settings', () => {
    expect(syncConfig({ ...env, VITE_FAKE_AUTH: '1' })).toEqual({ mode: 'fake' })
  })

  it('reads the build settings when called', () => {
    vi.stubEnv('VITE_FAKE_AUTH', '1')
    expect(syncConfig()).toEqual({ mode: 'fake' })
  })
})

describe('loadRemote', () => {
  it('gives nothing when off', async () => {
    expect(await loadRemote({ mode: 'off' })).toBeNull()
  })

  it('builds the fake, signed out', async () => {
    vi.stubEnv('VITE_FAKE_AUTH', '1')
    const remote = await loadRemote({ mode: 'fake' })
    expect(await remote.getUser()).toBeNull()
  })

  it('builds a Supabase remote', async () => {
    const remote = await loadRemote({ mode: 'supabase', url: 'https://x.supabase.co', anonKey: 'anon' })
    expect(await remote.getUser()).toBeNull()
  })
})

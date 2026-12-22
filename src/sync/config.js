// Chooses where accounts and progress live, from the build's settings.

// Each variable is named so that the build inlines only these.
const buildEnv = () => ({
  VITE_FAKE_AUTH: import.meta.env.VITE_FAKE_AUTH,
  VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY,
})

export function syncConfig(env = buildEnv()) {
  if (env.VITE_FAKE_AUTH === '1') return { mode: 'fake' }
  const url = env.VITE_SUPABASE_URL
  const anonKey = env.VITE_SUPABASE_ANON_KEY
  return url && anonKey ? { mode: 'supabase', url, anonKey } : { mode: 'off' }
}

// The remote for a config, or null when accounts are off.
export async function loadRemote(config) {
  if (config.mode === 'supabase') {
    const [{ createClient }, { createSupabaseRemote }] = await Promise.all([
      import('@supabase/supabase-js'),
      import('./supabaseRemote.js'),
    ])
    const auth = { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' }
    return createSupabaseRemote(createClient(config.url, config.anonKey, { auth }))
  }
  if (config.mode === 'fake') {
    // Tested against the build setting itself, so other builds drop the fake altogether.
    const fake = import.meta.env.VITE_FAKE_AUTH === '1' ? await import('./fakeRemote.js') : null
    return fake && fake.createFakeRemote({ storage: window.localStorage })
  }
  return null
}

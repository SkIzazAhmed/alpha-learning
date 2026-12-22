// A short two-note "money in" blip made with Web Audio; no sound files. Silent where
// Web Audio is missing or blocked.
let context

export function playBlip() {
  const AudioContext = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
  if (!AudioContext) return
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') context.resume()?.catch(() => {})
    const t = context.currentTime
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.08, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
    gain.connect(context.destination)
    const tone = context.createOscillator()
    tone.type = 'triangle'
    tone.frequency.setValueAtTime(880, t)
    tone.frequency.setValueAtTime(1320, t + 0.07)
    tone.connect(gain)
    tone.start(t)
    tone.stop(t + 0.18)
  } catch {
    // sound is a nicety; never let it break the page
  }
}

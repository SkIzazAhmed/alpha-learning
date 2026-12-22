// Data the shared labs use: the build-an-alpha parts and the fitness lab's presets.
import { BUILD_PARTS, assemble } from './buildAlpha'

export { BUILD_PARTS, assemble }

export const FITNESS_PRESETS = [
  { label: 'Failing alpha (challenge)', sharpe: 1.8, returns: 5, turnover: 40, challenge: true },
  { label: 'A strong regular alpha', sharpe: 2.4, returns: 12, turnover: 15 },
  { label: 'A low-fitness Power Pool-style alpha', sharpe: 1.6, returns: 6.5, turnover: 28 },
]

// Shown once, under the fitness lab's checks.
export const THRESHOLDS_NOTE =
  "These are BRAIN's Delay 1 thresholds today: Sharpe ≥ 1.25, fitness ≥ 1.0, turnover 1–70% and correlation below 0.7. The book's 2015 WebSim numbers differ."

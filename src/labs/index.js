// The simulators, keyed by the lab names lesson content uses. Each takes { onChallengeWon }.
import { lazy } from 'react'

// Labs (and Recharts with them) load only when a screen shows one.
export const LAB_LOADERS = {
  'build-alpha': () => import('./BuildAlphaLab.jsx'),
  fitness: () => import('./FitnessLab.jsx'),
  turnover: () => import('./TurnoverLab.jsx'),
  overfit: () => import('./OverfitLab.jsx'),
  drawdown: () => import('./DrawdownLab.jsx'),
  diversity: () => import('./DiversityLab.jsx'),
}

export const LABS = Object.fromEntries(Object.entries(LAB_LOADERS).map(([id, load]) => [id, lazy(load)]))

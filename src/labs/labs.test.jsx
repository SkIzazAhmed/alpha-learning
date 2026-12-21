import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import FitnessLab from './FitnessLab.jsx'
import TurnoverLab from './TurnoverLab.jsx'
import OverfitLab from './OverfitLab.jsx'
import DrawdownLab from './DrawdownLab.jsx'
import DiversityLab from './DiversityLab.jsx'
import BuildAlphaLab from './BuildAlphaLab.jsx'
import { LAB_LOADERS } from '@/station/StationPage.jsx'
import { FITNESS_PRESETS, BUILD_PARTS, THRESHOLDS_NOTE, assemble } from '@/content/stations.js'
import { buildCurves, bestDecay } from '@/sim/turnover.js'
import { simulatePnl, maxDrawdown } from '@/sim/drawdown.js'
import { POOL, BEST_FOUR_INDICES } from '@/sim/diversity.js'
import { YEAR_TICKS } from './parts.jsx'

afterEach(() => vi.restoreAllMocks())

const slider = (name) => screen.getByRole('slider', { name })
function press(thumb, key, times = 1) {
  fireEvent.focus(thumb)
  for (let i = 0; i < times; i++) fireEvent.keyDown(thumb, { key })
}
const SLOW = 30000

const LAB_CASES = [
  ['Fitness', FitnessLab],
  ['Turnover', TurnoverLab],
  ['Overfit', OverfitLab],
  ['Drawdown', DrawdownLab],
  ['Diversity', DiversityLab],
  ['BuildAlpha', BuildAlphaLab],
]

describe('every lab', () => {
  it.each(LAB_CASES)('%s says its data is made up', (_, Lab) => {
    render(<Lab onChallengeWon={() => {}} />)
    expect(screen.getByText('Made-up data, for learning only.')).toBeInTheDocument()
  })

  it.each(LAB_CASES)('%s sliders have a visible label and value', (_, Lab) => {
    render(<Lab onChallengeWon={() => {}} />)
    for (const thumb of screen.queryAllByRole('slider')) {
      const labelId = thumb.getAttribute('aria-labelledby')
      expect(labelId).toBeTruthy()
      const label = document.getElementById(labelId)
      expect(label.textContent.trim()).not.toBe('')
      const value = label.parentElement.querySelector('output')
      expect(value.textContent.trim()).not.toBe('')
      expect(thumb.getAttribute('aria-valuetext')).toBe(value.textContent)
    }
  })

  it('StationPage wires a real lab for each station', async () => {
    expect((await LAB_LOADERS.start()).default).toBe(BuildAlphaLab)
    expect((await LAB_LOADERS.metrics()).default).toBe(FitnessLab)
    expect((await LAB_LOADERS.turnover()).default).toBe(TurnoverLab)
    expect((await LAB_LOADERS.overfitting()).default).toBe(OverfitLab)
    expect((await LAB_LOADERS.drawdowns()).default).toBe(DrawdownLab)
    expect((await LAB_LOADERS.diversity()).default).toBe(DiversityLab)
  })
})

describe('FitnessLab', () => {
  it('loads the challenge preset and shows the formula and checks', () => {
    render(<FitnessLab onChallengeWon={() => {}} />)
    expect(slider('Sharpe')).toHaveAttribute('aria-valuenow', '1.8')
    expect(slider('Returns')).toHaveAttribute('aria-valuenow', '5')
    expect(slider('Turnover')).toHaveAttribute('aria-valuenow', '40')
    expect(screen.getByText(/1\.80 × √\(0\.050 ÷ 0\.400\)/)).toBeInTheDocument()
    expect(screen.getAllByText('Fail').length).toBeGreaterThan(0)
    expect(screen.getByText('Sharpe ≥ 1.25').closest('li')).toHaveTextContent('Pass')
  })

  it("shows today's thresholds note under the checks", () => {
    render(<FitnessLab onChallengeWon={() => {}} />)
    expect(screen.getByText(THRESHOLDS_NOTE)).toBeInTheDocument()
  })

  it('wins when only Turnover moves and all checks pass', () => {
    const won = vi.fn()
    render(<FitnessLab onChallengeWon={won} />)
    press(slider('Turnover'), 'ArrowLeft', 28)
    expect(slider('Turnover')).toHaveAttribute('aria-valuenow', '12')
    expect(won).toHaveBeenCalled()
  })

  it('does not win when Sharpe and Returns both move', () => {
    const won = vi.fn()
    render(<FitnessLab onChallengeWon={won} />)
    press(slider('Sharpe'), 'ArrowRight', 10)
    press(slider('Returns'), 'ArrowRight', 20)
    expect(screen.getAllByText('Pass')).toHaveLength(3)
    expect(won).not.toHaveBeenCalled()
    expect(screen.getByText(/moved more than one/i)).toBeInTheDocument()
  })

  it('only hints about moving one slider when starting from the failing alpha', () => {
    render(<FitnessLab onChallengeWon={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: FITNESS_PRESETS[1].label }))
    expect(screen.getAllByText('Pass')).toHaveLength(3)
    expect(screen.queryByText(/moved more than one/i)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: FITNESS_PRESETS[0].label }))
    press(slider('Sharpe'), 'ArrowRight', 10)
    press(slider('Returns'), 'ArrowRight', 20)
    expect(screen.getByText(/moved more than one/i)).toBeInTheDocument()
  })

  it('preset buttons wrap their text instead of forcing a wide row', () => {
    render(<FitnessLab onChallengeWon={() => {}} />)
    for (const p of FITNESS_PRESETS) {
      const b = screen.getByRole('button', { name: p.label })
      expect(b.className).toContain('whitespace-normal')
      expect(b.className).not.toMatch(/(^|\s)whitespace-nowrap(\s|$)/)
    }
  })

  it('other presets load without winning', () => {
    const won = vi.fn()
    render(<FitnessLab onChallengeWon={won} />)
    fireEvent.click(screen.getByRole('button', { name: FITNESS_PRESETS[1].label }))
    expect(slider('Sharpe')).toHaveAttribute('aria-valuenow', '2.4')
    expect(won).not.toHaveBeenCalled()
  })
})

describe('FitnessLab round trip', () => {
  it('still wins after Sharpe is moved away and back to the preset', () => {
    const won = vi.fn()
    render(<FitnessLab onChallengeWon={won} />)
    press(slider('Sharpe'), 'ArrowRight')
    press(slider('Sharpe'), 'ArrowLeft')
    expect(slider('Sharpe')).toHaveAttribute('aria-valuenow', '1.8')
    press(slider('Turnover'), 'ArrowLeft', 28)
    expect(won).toHaveBeenCalled()
  })
})

describe('TurnoverLab', () => {
  it('shows a pending message, then the stats, and wins at the best decay', async () => {
    const won = vi.fn()
    render(<TurnoverLab onChallengeWon={won} />)
    expect(screen.getByText('Running the simulation…')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Running the simulation…')).toBeNull(), { timeout: 20000 })
    expect(screen.getByText('Sharpe before costs')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Medium' })).toHaveAttribute('aria-checked', 'true')
    expect(slider('Decay (days)')).toHaveAttribute('aria-valuenow', '1')
    expect(slider('Trading cost (bps)')).toHaveAttribute('aria-valuenow', '5')
    const best = bestDecay(buildCurves('medium'), 5)
    press(slider('Decay (days)'), 'ArrowRight', best - 1)
    await waitFor(() => expect(won).toHaveBeenCalled())
  }, 60000)

  it("does not win from the previous speed's curves right after a speed change", async () => {
    const won = vi.fn()
    render(<TurnoverLab onChallengeWon={won} />)
    await waitFor(() => expect(screen.queryByText('Running the simulation…')).toBeNull(), { timeout: 20000 })
    fireEvent.click(screen.getByRole('radio', { name: 'Slow data' }))
    await waitFor(() => expect(screen.queryByText('Running the simulation…')).toBeNull(), { timeout: 20000 })
    const slowBest = bestDecay(buildCurves('slow'), 5)
    press(slider('Decay (days)'), 'ArrowRight', slowBest - 1)
    expect(won).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('radio', { name: 'Medium' }))
    expect(won).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByText('Running the simulation…')).toBeNull(), { timeout: 20000 })
    expect(won).not.toHaveBeenCalled()
  }, 60000)

  it('does not win at a different cost', async () => {
    const won = vi.fn()
    render(<TurnoverLab onChallengeWon={won} />)
    await waitFor(() => expect(screen.queryByText('Running the simulation…')).toBeNull(), { timeout: 20000 })
    const best = bestDecay(buildCurves('medium'), 5)
    press(slider('Trading cost (bps)'), 'ArrowRight', 3)
    press(slider('Decay (days)'), 'ArrowRight', best - 1)
    expect(won).not.toHaveBeenCalled()
  }, 60000)
})

describe('OverfitLab', () => {
  it('wins after a run at 3 and a run at 50 or more', async () => {
    const won = vi.fn()
    render(<OverfitLab onChallengeWon={won} />)
    expect(slider('Variations tested')).toHaveAttribute('aria-valuenow', '7')
    press(slider('Variations tested'), 'ArrowLeft', 4)
    fireEvent.click(screen.getByRole('button', { name: 'Run backtests' }))
    expect(screen.getByText('Best in-sample Sharpe (2 years)').parentElement).not.toHaveTextContent('–')
    expect(screen.queryByText(/Averaging 40 repeats|Over 40 repeats/)).toBeInTheDocument()
    expect(won).not.toHaveBeenCalled()
    expect(screen.getByRole('img', { name: /Next year \(unseen\)/ })).toBeInTheDocument()
    press(slider('Variations tested'), 'PageUp', 5)
    fireEvent.click(screen.getByRole('button', { name: 'Run backtests' }))
    await waitFor(() => expect(screen.getByText(/Over 40 repeats with 53 variations/)).toBeInTheDocument(), { timeout: 20000 })
    expect(won).toHaveBeenCalled()
  }, SLOW)

  it('does not win with only one kind of run', () => {
    const won = vi.fn()
    render(<OverfitLab onChallengeWon={won} />)
    fireEvent.click(screen.getByRole('button', { name: 'Run backtests' }))
    fireEvent.click(screen.getByRole('button', { name: 'Run backtests' }))
    expect(won).not.toHaveBeenCalled()
  })
})

describe('three-year charts', () => {
  it('mark each year where it starts: 0, 252 and 504 trading days', () => {
    expect(YEAR_TICKS).toEqual([
      { x: 0, label: 'Year 1' },
      { x: 252, label: 'Year 2' },
      { x: 504, label: 'Year 3' },
    ])
  })
})

describe('DrawdownLab', () => {
  function trueDepth() {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    const seed = (0.5 * 1e9) | 0
    return maxDrawdown(simulatePnl({ sharpe: 2, seed })).depth * 100
  }

  it('wins when the guess matches the true drawdown on reveal', () => {
    const depth = trueDepth()
    const won = vi.fn()
    render(<DrawdownLab onChallengeWon={won} />)
    expect(screen.getByText('Max drawdown').parentElement).toHaveTextContent('?')
    expect(screen.getByText('Yearly returns').parentElement).toHaveTextContent('?')
    press(slider('Your guess: worst drawdown'), 'Home')
    press(slider('Your guess: worst drawdown'), 'ArrowRight', Math.round(depth * 2))
    fireEvent.click(screen.getByRole('button', { name: 'Reveal' }))
    expect(screen.getByText('Max drawdown').parentElement).toHaveTextContent(`${depth.toFixed(1)}%`)
    expect(won).toHaveBeenCalled()
  })

  it('does not win on a bad guess, and changing Sharpe hides the reveal', () => {
    const depth = trueDepth()
    const won = vi.fn()
    render(<DrawdownLab onChallengeWon={won} />)
    press(slider('Your guess: worst drawdown'), depth > 15 ? 'Home' : 'End')
    fireEvent.click(screen.getByRole('button', { name: 'Reveal' }))
    expect(won).not.toHaveBeenCalled()
    expect(screen.getByText('Max drawdown').parentElement).not.toHaveTextContent('?')
    press(slider('Alpha Sharpe'), 'ArrowRight')
    expect(screen.getByText('Max drawdown').parentElement).toHaveTextContent('?')
    fireEvent.click(screen.getByRole('button', { name: 'Reveal' }))
    fireEvent.click(screen.getByRole('button', { name: 'New history' }))
    expect(screen.getByText('Max drawdown').parentElement).toHaveTextContent('?')
  })

  it('changing the guess after Reveal hides the answer again', () => {
    trueDepth()
    render(<DrawdownLab onChallengeWon={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Reveal' }))
    expect(screen.getByText('Max drawdown').parentElement).not.toHaveTextContent('?')
    press(slider('Your guess: worst drawdown'), 'ArrowRight')
    expect(screen.getByText('Max drawdown').parentElement).toHaveTextContent('?')
  })
})

describe('DiversityLab', () => {
  const pick = (i) => fireEvent.click(screen.getByRole('button', { name: `${POOL[i].name} · Sharpe ${POOL[i].sharpe}` }))

  it('shows combined Sharpe for the defaults', () => {
    render(<DiversityLab onChallengeWon={() => {}} />)
    // 1.5 * sqrt(10 / (1 + 9 * 0.7)) = 1.5 * sqrt(10 / 7.3)
    expect(screen.getByText('Combined Sharpe').parentElement).toHaveTextContent('1.76')
  })

  it('wins on the best four', () => {
    const won = vi.fn()
    render(<DiversityLab onChallengeWon={won} />)
    BEST_FOUR_INDICES.forEach(pick)
    expect(screen.getByText(/% of the best possible four/)).toHaveTextContent('100%')
    expect(won).toHaveBeenCalled()
  })

  it('does not win on the top four by Sharpe, and flags the correlated pair', () => {
    const won = vi.fn()
    render(<DiversityLab onChallengeWon={won} />)
    ;[0, 1, 2, 5].forEach(pick)
    expect(screen.getByText(/BRAIN would flag this pair/)).toBeInTheDocument()
    expect(won).not.toHaveBeenCalled()
  })

  it('allows at most four picks and toggles off', () => {
    render(<DiversityLab onChallengeWon={() => {}} />)
    ;[0, 1, 2].forEach(pick)
    expect(screen.getByText('Picked 3 of 4.', { exact: false })).toBeInTheDocument()
    ;[3, 4].forEach(pick)
    expect(screen.getByRole('button', { name: `${POOL[4].name} · Sharpe ${POOL[4].sharpe}` })).toHaveAttribute('aria-pressed', 'false')
    pick(0)
    expect(screen.getByRole('button', { name: `${POOL[0].name} · Sharpe ${POOL[0].sharpe}` })).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('BuildAlphaLab', () => {
  it('shows a prompt, then the assembled alpha and wins when complete', () => {
    const won = vi.fn()
    render(<BuildAlphaLab onChallengeWon={won} />)
    expect(screen.getByText('Pick one of each to see your alpha.')).toBeInTheDocument()
    const choice = { field: 'revisions', timeSeries: 'ts_mean20', crossSection: 'rank', neutralize: 'industry' }
    const groups = { field: 'Data field', timeSeries: 'Time-series step', crossSection: 'Cross-sectional step', neutralize: 'Neutralize by' }
    for (const [key, name] of Object.entries(groups)) {
      expect(won).not.toHaveBeenCalled()
      const part = BUILD_PARTS[key].find((p) => p.id === choice[key])
      const group = screen.getByRole('radiogroup', { name })
      fireEvent.click(within(group).getByRole('radio', { name: part.label }))
      expect(screen.getByText(part.explain)).toBeInTheDocument()
    }
    expect(screen.getByText(assemble(choice)).tagName).toBe('CODE')
    expect(won).toHaveBeenCalled()
  })
})

// Parts for the "Start here" station. Each `code` is a template where the
// lone token `x` stands for whatever the previous step produced.

export const BUILD_PARTS = {
  field: [
    { id: 'iv_skew', label: 'Options IV skew', code: 'implied_volatility_call_180 - implied_volatility_put_180',
      explain: 'Compares what traders pay for call options against put options, which hints at which way they lean.' },
    { id: 'revisions', label: 'Analyst revisions', code: 'anl4_eps_revision',
      explain: 'Tracks how analysts are raising or cutting their earnings forecasts.' },
    { id: 'reversal', label: 'Short-term reversal', code: '-returns',
      explain: 'Bets that stocks which just rose will slip back, and stocks which just fell will bounce.' },
  ],
  timeSeries: [
    { id: 'ts_rank60', label: 'Rank over 60 days', code: 'ts_rank(x, 60)',
      explain: 'Shows where today\'s value sits compared with the same stock\'s last 60 days.' },
    { id: 'ts_mean20', label: 'Average over 20 days', code: 'ts_mean(x, 20)',
      explain: 'Smooths out day-to-day noise by averaging the last 20 days.' },
    { id: 'ts_delta5', label: 'Change over 5 days', code: 'ts_delta(x, 5)',
      explain: 'Looks at how much the value has moved in the last 5 days.' },
  ],
  crossSection: [
    { id: 'rank', label: 'Rank across stocks', code: 'rank(x)',
      explain: 'Lines all stocks up from lowest to highest, so extreme values can\'t dominate.' },
    { id: 'zscore', label: 'Z-score across stocks', code: 'zscore(x)',
      explain: 'Measures how far each stock sits from the average of all stocks, in standard steps.' },
  ],
  neutralize: [
    { id: 'industry', label: 'Industry', code: 'group_neutralize(x, industry)',
      explain: 'Compares each stock only with others in its industry, so no sector bet sneaks in.' },
    { id: 'subindustry', label: 'Subindustry', code: 'group_neutralize(x, subindustry)',
      explain: 'Does the same with smaller, more closely matched groups of companies.' },
    { id: 'market', label: 'Market (no grouping)', code: 'x',
      explain: 'Leaves the signal as it is, so the whole market is one group.' },
  ],
}

const STEPS = ['field', 'timeSeries', 'crossSection', 'neutralize']

function find(group, id) {
  return BUILD_PARTS[group].find((p) => p.id === id)
}

// Returns the finished expression, or null until all four parts are chosen.
export function assemble(choice) {
  if (!choice) return null
  let expr = null
  for (const group of STEPS) {
    const part = find(group, choice[group])
    if (!part) return null
    expr = group === 'field' ? part.code : part.code.replace(/\bx\b/, () => expr)
  }
  return expr
}

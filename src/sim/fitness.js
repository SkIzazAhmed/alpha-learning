// BRAIN-style fitness and the submission checks shown in the app.

// returns and turnover are fractions (0.05 = 5%). Turnover is floored at 12.5%.
export function fitness({ sharpe, returns, turnover }) {
  return sharpe * Math.sqrt(Math.abs(returns) / Math.max(turnover, 0.125))
}

export function checks({ sharpe, fitness, turnover }) {
  return [
    { id: 'sharpe', label: 'Sharpe ≥ 1.25', pass: sharpe >= 1.25 },
    { id: 'fitness', label: 'Fitness ≥ 1.0', pass: fitness >= 1.0 },
    { id: 'turnover', label: 'Turnover between 1% and 70%', pass: turnover >= 0.01 && turnover <= 0.7 },
  ]
}

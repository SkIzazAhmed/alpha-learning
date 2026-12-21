import { BUILD_PARTS, assemble } from './buildAlpha'

export { BUILD_PARTS, assemble }

export const FITNESS_PRESETS = [
  { label: 'Failing alpha (challenge)', sharpe: 1.8, returns: 5, turnover: 40, challenge: true },
  { label: 'A strong regular alpha', sharpe: 2.4, returns: 12, turnover: 15 },
  { label: 'A low-fitness Power Pool-style alpha', sharpe: 1.6, returns: 6.5, turnover: 28 },
]

// Shown once, under the Metrics checks.
export const THRESHOLDS_NOTE =
  "These are BRAIN's Delay 1 thresholds today: Sharpe ≥ 1.25, fitness ≥ 1.0, turnover 1–70% and correlation below 0.7. The book's 2015 WebSim numbers differ."

export const STATIONS = [
  {
    id: 'start',
    name: 'Start here',
    book: { chapter: 1, page: 3 },
    idea: 'An alpha is a formula that gives every stock a weight each day: buy the positive ones, short the negative ones. On BRAIN you build it from data fields and operators, and a backtest scores it. Build one below, part by part.',
    challenge: { text: 'Pick all four parts to assemble a complete alpha.', xp: 20 },
    quiz: [
      {
        q: 'What does an alpha on BRAIN produce each day?',
        options: ['A buy or sell call on one stock', 'A weight for every stock in the universe', "Tomorrow's closing price", 'A list of news headlines'],
        answer: 1,
        why: 'An alpha scores the whole universe. Positive weights are bought, negative weights are sold short.',
      },
      {
        q: 'Why do most alphas buy some stocks and short others?',
        options: ['To pay more trading costs', "So the whole market's rises and falls cancel out", 'Because BRAIN bans buying only', 'To raise turnover'],
        answer: 1,
        why: 'Long and short sides of equal size leave only the stock-picking bet.',
      },
      {
        q: 'What does group_neutralize(x, industry) do?',
        options: ['Compares each stock only with others in its industry', "Multiplies x by the industry's size", 'Removes an industry from the universe', "Nothing; it's a comment"],
        answer: 0,
        why: "It subtracts each industry's average, so a bet on a whole sector doesn't sneak in.",
      },
    ],
  },
  {
    id: 'metrics',
    name: 'Metrics',
    book: { chapter: 30, page: 187 },
    idea: 'Every number BRAIN shows you summarises one daily PnL series. Sharpe is how steadily it earns, returns are how much, turnover is how much it trades. Fitness rolls all three into one score: Sharpe × √(returns ÷ max(turnover, 12.5%)).',
    challenge: { text: 'Load the failing alpha, then make it pass by moving only one slider.', xp: 20 },
    quiz: [
      {
        q: 'Alpha A: Sharpe 2.0, returns 4%, turnover 50%. Alpha B: Sharpe 1.6, returns 12%, turnover 15%. Which has the higher fitness?',
        options: ['A, because its Sharpe is higher', 'B', 'They are about equal', "You can't tell without the drawdown"],
        answer: 1,
        why: 'A: 2.0 × √(0.04÷0.50) ≈ 0.57. B: 1.6 × √(0.12÷0.15) ≈ 1.43. Low returns and heavy trading sink A despite the better Sharpe.',
      },
      {
        q: "An alpha's turnover falls from 10% to 5%, with Sharpe and returns unchanged. What happens to fitness?",
        options: ['It rises by about 41%', 'It doubles', 'Nothing', 'It falls'],
        answer: 2,
        why: 'Fitness divides by max(turnover, 12.5%). Both 10% and 5% are below the floor, so the denominator stays at 12.5%.',
      },
      {
        q: 'What does Sharpe actually measure?',
        options: ['Total profit over the backtest', 'Profit per unit of day-to-day ups and downs', 'How often the alpha trades', 'The single worst losing day'],
        answer: 1,
        why: 'Mean daily PnL ÷ its standard deviation, × √252. A smooth small earner can beat a bumpy big one.',
      },
    ],
  },
  {
    id: 'turnover',
    name: 'Turnover',
    book: { chapter: 9, page: 51 },
    idea: "BRAIN's simulator trades for free; the real world doesn't. Decay averages your signal over several days, so positions change less. Too little and costs eat the profit; too much and the signal goes stale. Somewhere in between is the sweet spot.",
    challenge: { text: 'At 5 bps, find a decay within 1 day of the best after-cost Sharpe.', xp: 20 },
    quiz: [
      {
        q: 'Why do price-reversion alphas usually turn over more than fundamental ones?',
        options: ['They hold more stocks', 'Prices change every tick; earnings figures change a few times a year', 'BRAIN charges them more', 'They use more operators'],
        answer: 1,
        why: 'The signal can only change as fast as its data does. Fast data means fast-changing positions.',
      },
      {
        q: 'An alpha works in the most liquid US stocks. You move it to a market where spreads are 5–6 times wider. What should you test first?',
        options: ['Nothing changes, Sharpe is what matters', 'Its performance at lower turnover, for example with more decay', 'A shorter decay so it reacts faster', 'Removing neutralization'],
        answer: 1,
        why: 'Each $ traded now costs 5–6 times more, so the same turnover eats far more of the profit. See how much return survives slower trading.',
      },
      {
        q: 'Turnover margin is profit divided by total $ traded. What does a high margin tell you?',
        options: ['The alpha trades a lot', 'Each trade earns enough to survive real costs', 'The alpha has low drawdowns', 'The alpha is highly correlated'],
        answer: 1,
        why: "It's a measure of tradability: how much is left per $ traded after you think about spreads and fees.",
      },
    ],
  },
  {
    id: 'overfitting',
    name: 'Overfitting',
    book: { chapter: 10, page: 55 },
    idea: 'Every strategy here is pure noise: none of them can predict anything. Try enough of them and the best one will still look brilliant in-sample. Then watch what it does in the year after.',
    challenge: { text: 'Run it once with 3 or fewer variations and once with 50 or more.', xp: 20 },
    quiz: [
      {
        q: 'You test 50 random tweaks of a field and keep the one with the best in-sample Sharpe. If the field has no real signal, what Sharpe should you expect afterwards?',
        options: ['About the same as in-sample', 'About half of it', 'About zero', 'Negative, always'],
        answer: 2,
        why: "Picking the best of many noise series selects luck, not skill. Luck doesn't repeat.",
      },
      {
        q: 'Which is a real out-of-sample test?',
        options: ['Fit on 2015–2020, check on 2010–2014', 'Fit on half the stocks, check on the other half', 'Fit on history, then track it on new data that arrives afterwards', 'Re-run the same backtest with another seed'],
        answer: 2,
        why: "Older years and other stocks are correlated with what you fitted, so they leak information. Only data that didn't exist yet is truly unseen.",
      },
      {
        q: 'Which alpha is least likely to be overfit?',
        options: ['Five operators with tuned windows of 17, 43 and 211 days', 'A simple expression with a clear economic reason behind it', 'The one with the highest in-sample Sharpe', 'The one that passed after the most retries'],
        answer: 1,
        why: 'Fewer knobs and a reason to work mean less room to fit noise.',
      },
    ],
  },
  {
    id: 'drawdowns',
    name: 'Drawdowns',
    book: { chapter: 13, page: 71 },
    idea: 'A drawdown is the fall from a peak to the low that follows it. Sharpe averages over every day, so it can hide one terrible stretch. Look at two things: how deep the worst one goes, and how long it lasts.',
    challenge: { text: 'Guess within a quarter of the true drawdown (or 1 point, whichever is bigger).', xp: 20 },
    quiz: [
      {
        q: 'An alpha is up 15% since it started, hits its peak, then slides to 11%. What is the drawdown?',
        options: ['4%', '11%', '15%', '26%'],
        answer: 0,
        why: "It's measured from the peak: 15% − 11% = 4 percentage points.",
      },
      {
        q: 'Which two things about drawdowns should you check in a backtest?',
        options: ['The first and the last', 'The deepest one and how long it lasted', 'The average and the median', 'Only the one in the latest year'],
        answer: 1,
        why: "Depth tells you the pain; duration tells you how long you'd be waiting and wondering if the alpha is broken.",
      },
      {
        q: 'Which helps reduce future drawdowns?',
        options: ['Bigger bets on the best few stocks', 'Limiting exposure to single stocks, sectors and well-known factors', 'Raising turnover', 'Removing decay'],
        answer: 1,
        why: 'Neutralization and caps on concentration remove the shared risks that cause sudden collapses, even if in-sample returns dip a little.',
      },
    ],
  },
  {
    id: 'diversity',
    name: 'Diversity',
    book: { chapter: 15, page: 85 },
    idea: "WorldQuant blends thousands of alphas, so a new one is worth what it adds. Ten alphas that move together act like one. Ten that don't can combine into something far steadier than any of them.",
    challenge: { text: 'Reach at least 97% of the best possible four.', xp: 20 },
    quiz: [
      {
        q: 'Ten alphas, each Sharpe 1.5, average correlation 0.7. Roughly what is the combined Sharpe?',
        options: ['15', '4.7', 'About 1.8', '1.5 exactly'],
        answer: 2,
        why: '1.5 × √(10 ÷ (1 + 9 × 0.7)) ≈ 1.76. They mostly duplicate each other.',
      },
      {
        q: 'Your portfolio is full of options-skew alphas. Which addition helps more?',
        options: ['Sharpe 2.4, correlation 0.75 with them', 'Sharpe 1.4, correlation 0.1 with them'],
        answer: 1,
        why: 'The weaker but unrelated alpha brings new information; the strong one mostly repeats what you have.',
      },
      {
        q: 'Two alphas use completely different formulas, yet their correlation is 0.8. How?',
        options: ['BRAIN calculates correlation on the formula text', 'Their daily PnL moves together because they end up holding similar stocks', 'They use the same decay', 'Correlation is random'],
        answer: 1,
        why: 'Correlation is measured on PnL, not code. Hidden shared bets (size, reversal, sector) make different formulas behave alike.',
      },
    ],
  },
]

// 50 per station: the challenge plus 10 per quiz question.
export const TOTAL_XP = STATIONS.reduce((xp, s) => xp + s.challenge.xp + 10 * s.quiz.length, 0)

export function stationById(id) {
  return STATIONS.find((s) => s.id === id)
}

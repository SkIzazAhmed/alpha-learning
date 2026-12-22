// World 1, Level 1: Chapter 1 of Finding Alphas (printed page 3).
// Written fresh from the chapter's ideas; no text from the book.

const money = (n) => `$${n.toLocaleString('en-US')}`
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
const signedMoney = (n) => (n > 0 ? `+${money(n)}` : n < 0 ? `−${money(-n)}` : '$0')

const L1 = 'w1-ch1-l1'
const L2 = 'w1-ch1-l2'
const L3 = 'w1-ch1-l3'
const L4 = 'w1-ch1-l4'

// The notes follow two made-up companies, Stride (shoes) and Volt (phones).
const lessons = [
  {
    id: L1,
    title: 'What an alpha is',
    notes: [
      'Say you notice something: when Stride’s online orders jump in a month, its stock tends to beat other shoe stocks over the next few weeks.',
      'That hunch is already an alpha in its first form, an opinion with a reason behind it.',
      'Turn it into a formula, like this month’s orders divided by last month’s, and every stock gets a score each day. The score is a forecast: higher means you expect that stock to do better than the rest.',
      'Add settings, such as which stocks to cover, and you have the code form. The code can be one line or a long program; both can say the same thing.',
      'Can hunches still pay when so many people watch prices? Prices don’t fix themselves. They get to fair value because people trade on gaps like this one, and an alpha tries to be one of those trades.',
    ],
    example:
      'Opinion: stocks that drop sharply on no news tend to recover. Forecast: the more a stock fell today, the higher its score for tomorrow. Code: rank(-returns), run on the 3,000 biggest US stocks.',
    remember: 'One alpha, three forms: an opinion, a forecast for every stock, and the code that makes it.',
    activities: [
      {
        type: 'match',
        prompt: 'Match each form of an alpha to what it looks like.',
        pairs: [
          ['Code', 'A formula plus its settings'],
          ['Forecast', 'A number per stock for how well it should do'],
          ['Opinion', 'A reasoned view of why some stocks will beat others'],
        ],
        explain: 'All three describe the same alpha. You often start from an opinion, write it as code, and the code gives a forecast for every stock.',
      },
      {
        type: 'mcq',
        q: 'Markets are close to efficient. Why can an alpha still make money?',
        options: [
          'Markets are never efficient, so almost any idea works',
          'Prices only reach fair value because people trade on gaps, and an alpha aims to be one of those trades',
          'An alpha that trades every single day will always beat the market, because more trades mean more chances to win',
        ],
        answer: 1,
        explain: 'Efficiency doesn’t happen by itself. A gap between price and value closes because someone trades on it, and an alpha earns by being one of those traders. Trading a lot guarantees nothing.',
      },
    ],
  },
  {
    id: L2,
    title: 'Positions, day by day',
    notes: [
      'Monday your alpha holds $300 of Stride and −$300 of Volt. Tuesday it wants $200 of Stride and −$400 of Volt. So on Tuesday you sell $100 of Stride and short $100 more of Volt.',
      'Write down every day’s holdings and you get a table: one row per day, one column per stock. That table is the alpha. Your trades are just the gaps between rows.',
      'Signs matter. +$300 means you own it. −$300 means you sold it short, so you gain when the price falls.',
      'Your daily profit goes up and down. The average day divided by how much the days swing is the information ratio; BRAIN shows a yearly version called Sharpe. Higher means more profit per unit of swing.',
      'If Stride’s forecast is twice Volt’s and the two are equally risky, give Stride twice the money. Bets sized to forecasts give the best Sharpe.',
    ],
    example:
      'Two alphas both average $100 a day. One’s days land between $80 and $120; the other’s between −$300 and $500. Same average, far bigger swing, so the second has a much lower Sharpe.',
    remember: 'The alpha is a table of holdings; the changes are your trades; size bets to forecasts.',
    activities: [
      {
        type: 'mcq',
        q: 'Your position in a stock is +$500 today and +$500 tomorrow. What do you trade in it tomorrow?',
        options: ['Buy $500 more', 'Sell $500', 'Nothing'],
        answer: 2,
        explain: 'Trades are the changes between one day’s row and the next. The position did not change, so there is nothing to trade.',
      },
      {
        type: 'mcq',
        q: 'Your alpha expects stock X to beat the average by twice as much as stock Y, and the two are equally risky. For the best Sharpe, how should the positions compare?',
        options: ['Equal amounts of X and Y', 'About twice as much X as Y', 'Only X, none of Y'],
        answer: 1,
        explain: 'With equally risky stocks, sizing each bet to its forecast gives the most profit for the amount of swing. Equal sizes waste the stronger forecast; putting everything on X lets one stock’s luck decide your day.',
      },
    ],
  },
  {
    id: L3,
    title: 'Changes carry the signal',
    notes: [
      'Start with a hunch: when Volt’s phone sales speed up, its stock climbs over the next month. As a one-sentence bet: “firms whose sales grew fastest will rise.” That is your hypothesis.',
      'What in the data would show it? Not the sales figure itself; big firms always sell a lot. You need how sales moved: this quarter divided by last (a ratio), or minus last (a difference).',
      'sales / ts_delay(sales, 63) fits. ts_delay gives the value 63 trading days back, so faster growth means a bigger number and more Volt held.',
      'When Volt reports a new quarter, the figure changes, then the price reacts, and your position changes with the figure. A field that never moves, like Volt’s founding year, has no news to give.',
      'On BRAIN, ts_delta(x, d) is x minus ts_delay(x, d). The builder below also ranks stocks against each other and compares each only with its industry.',
    ],
    example:
      'ts_delta(close, 5) is today’s price minus the price five days ago. Its hypothesis: last week’s risers keep rising. Put a minus sign in front and the hypothesis flips: last week’s risers fall back.',
    remember: 'Hypothesis first; then measure the change in the data that would show it.',
    activities: [
      {
        type: 'match',
        prompt: 'Match each expression to the hypothesis it states.',
        pairs: [
          ['ts_delta(close, 5)', 'Last week’s risers keep rising'],
          ['-ts_delta(close, 5)', 'Last week’s risers fall back'],
          ['sales / ts_delay(sales, 250)', 'Firms whose sales grew over the year do better'],
          ['rank(-returns)', 'Today’s biggest losers bounce back'],
        ],
        explain: 'Read each one as "buy more of the stocks where this is high". A minus sign turns the bet around. A ratio of today against a year ago measures growth.',
      },
      {
        type: 'mcq',
        q: 'Orbit traded 2 million shares a day 20 days ago and trades 3 million today. What does volume / ts_delay(volume, 20) give for Orbit, and what does it bet?',
        options: [
          'Exactly 3 million, the volume itself, so the busiest stocks always get the most money',
          '1 million, the change, so it bets that trading in Orbit will calm down again',
          '1.5: you hold more of the stocks whose trading picked up most',
        ],
        answer: 2,
        explain: 'ts_delay(volume, 20) is the volume 20 days back, so the ratio is 3 ÷ 2 = 1.5. A bigger ratio means trading grew faster, and a bigger value means a bigger position: the bet is that stocks drawing more trading do better.',
      },
      { type: 'sim', lab: 'build-alpha', task: 'Build a complete four-part alpha' },
    ],
  },
  {
    id: L4,
    title: 'What makes a good alpha',
    notes: [
      'Follow one idea round. You browse BRAIN’s analyst data, guess that raised forecasts lift prices, write the 20-day change in forecasts, simulate it, and submit once it passes. Then you browse again.',
      'A good Sharpe on past data only gets you in the door. Change 20 days to 15 or 25; if the result collapses, the first one was probably luck.',
      'Try it on other stocks or another region; a real effect usually shows up there too.',
      'Check the profit line. A good alpha keeps setting new highs; if its peak was years ago, the effect may have faded.',
      'If two versions score the same, keep the one with fewer tuned numbers that you can explain in a sentence.',
      'BRAIN today checks each Delay 1 submission, including Sharpe ≥ 1.25, fitness ≥ 1.0, turnover 1–70% and correlation below 0.7 with alphas you already submitted. The 2015 book’s numbers differ.',
    ],
    example:
      'Your alpha uses a 10-day window and scores Sharpe 1.6. With 9 days it falls to 0.4, with 11 days to 0.5. That lone spike at 10 is a warning: the alpha is fragile.',
    remember: 'Survives tweaks, works elsewhere, still earning, easy to explain. Then submit and go round again.',
    activities: [
      {
        type: 'order',
        prompt: 'Put the analyst-forecast alpha’s journey in order.',
        steps: [
          'Browse the analyst data on BRAIN',
          'Guess that raised forecasts lead to rising prices',
          'Write the 20-day change in forecasts as an expression',
          'Simulate it on past data',
          'Submit it once the checks pass',
        ],
        explain: 'Data first, then a guess about what moves prices, then the expression that turns the guess into positions. Only a simulation tells you whether it is worth submitting, and after that you start again.',
      },
      {
        type: 'mcq',
        q: 'Which alpha is most likely to keep working?',
        options: [
          'Sharpe 2.0, but only with a window of exactly 7 days',
          'Sharpe 1.5, about the same for 5 to 10 days, and it works in Europe too',
          'Sharpe 1.8 from a formula with twelve carefully tuned numbers that fit the past well',
        ],
        answer: 1,
        explain: 'Steady results across settings and regions point to a real effect. A result that needs one exact setting or many tuned numbers is more likely to be fitted to the past.',
      },
    ],
  },
]

const bank = [
  {
    id: 'w1-ch1-q01',
    q: 'Each day an alpha gives every stock a number. What is that number best thought of as?',
    options: [
      'The exact price it expects the stock to close at tomorrow',
      'A forecast of how it will do against the other stocks',
      'How much the stock moved today',
      'How risky the stock is',
    ],
    answer: 1,
    explain: 'The number is a forecast that lines stocks up against each other: higher means you expect it to do better, so you hold more. It needs no exact price, and today’s move or risk may feed into it but is not the output.',
    lesson: L1,
  },
  {
    id: 'w1-ch1-q02',
    q: 'A friend says: "Companies that keep cutting costs end up beating their rivals." In alpha terms, what is this?',
    options: [
      'A finished alpha ready to submit',
      'A forecast: it already gives every stock a number',
      'An opinion that could be written as a formula',
      'A backtest result',
    ],
    answer: 2,
    explain: 'It is the opinion form of an alpha. It gives no stock a number yet; for that you write it as a formula, which produces the forecast, and then you test it.',
    lesson: L1,
  },
  {
    id: 'w1-ch1-q03',
    q: 'If markets are close to efficient, why can alphas exist at all?',
    options: [
      'Prices reach fair value only because people trade on the gaps, and alphas are such trades',
      'Markets drift upward over time, so any alpha that simply holds stocks and waits will earn money',
      'Most traders ignore data, so any data-based idea wins',
      'Alphas earn by trading more often than everyone else',
    ],
    answer: 0,
    explain: 'A gap between price and value closes because someone trades on it, and an alpha earns by being among those trades. Riding the whole market’s rise is not stock picking, and trading more often guarantees nothing.',
    lesson: L1,
  },
  {
    id: 'w1-ch1-q04',
    q: 'An alpha can be seen as code, as a forecast or as an opinion. Which statement is right?',
    options: [
      'Only the code view matters on BRAIN',
      'An opinion can never be turned into code',
      'They describe the same alpha from different sides',
      'A forecast needs no data',
    ],
    answer: 2,
    explain: 'The three views are equivalent. A clear opinion can be coded, and the code gives a forecast for every stock.',
    lesson: L1,
  },
  {
    id: 'w1-ch1-q05',
    q: 'In your alpha’s position table, a stock’s cell is −$2,000 today. What does that mean?',
    options: ['You own $2,000 of it and gain if its price rises', 'You are short $2,000 of it and gain if it falls', 'You lost $2,000 on it so far today, whatever it does next', 'You will buy $2,000 of it when the market opens tomorrow'],
    answer: 1,
    explain: 'Cells are positions, not profits. A negative position is a short sale, which makes money when the price drops.',
    lesson: L2,
  },
  {
    id: 'w1-ch1-q06',
    q: 'Your position in a stock goes from +$1,000 today to +$1,500 tomorrow. What trade happens tomorrow?',
    options: ['Buy $1,500', 'Sell $500', 'No trade', 'Buy $500 more'],
    answer: 3,
    explain: 'Trades are the change between rows. Going from $1,000 to $1,500 means buying the $500 difference.',
    lesson: L2,
  },
  {
    id: 'w1-ch1-q07',
    q: 'Alpha A earns a little every day with small ups and downs. Alpha B earns the same on average but swings wildly. Which has the higher Sharpe?',
    options: ['A', 'B', 'They are the same', 'You can’t compare them'],
    answer: 0,
    explain: 'Sharpe is average profit divided by how much profit wobbles. Same average, smaller wobble: A has the higher Sharpe.',
    lesson: L2,
  },
  {
    id: 'w1-ch1-q08',
    q: 'Your alpha expects stock X to beat the average by 2% and stock Y by 1%. Both are equally risky. For the best Sharpe, how should you size them?',
    options: ['Equal amounts of each', 'More Y than X', 'About twice as much X as Y', 'Only X'],
    answer: 2,
    explain: 'With equally risky stocks, positions that follow the forecast give the most profit for the amount of swing, which is the best Sharpe. X’s forecast is twice Y’s, so X gets about twice the money; putting everything on X adds swing for no extra forecast.',
    lesson: L2,
  },
  {
    id: 'w1-ch1-q09',
    q: 'A teammate wrote an idea as a long program. You wrote the same idea as a one-line formula, and both hold the same positions every day. What is true?',
    options: [
      'The program is a different alpha because it is written differently',
      'They are the same alpha; either can be rewritten as the other',
      'The formula must be weaker because it is shorter',
      'Only the program can be tested',
    ],
    answer: 1,
    explain: 'An alpha is the positions it produces. A formula and a program that give the same positions are the same alpha in two forms of code.',
    lesson: L1,
  },
  {
    id: 'w1-ch1-q10',
    q: 'A data field for a stock has not changed in five years, while its price jumped around. Can that field explain the price moves?',
    options: [
      'Yes: data that holds steady for years is the most reliable kind to use',
      'Only if you rank it',
      'No: something that never changed cannot explain changes',
      'Only for large companies, whose data is more carefully kept',
    ],
    answer: 2,
    explain: 'Information is in change. A value that stayed put carries nothing new, so it cannot tell you why the price moved.',
    lesson: L3,
  },
  {
    id: 'w1-ch1-q11',
    q: 'Which expression measures change as a ratio?',
    options: ['close - ts_delay(close, 5)', 'close / ts_delay(close, 5)', 'rank(close)', 'close'],
    answer: 1,
    explain: 'Dividing today’s value by the value five days ago is a ratio. Subtracting them is a difference; the other two do not compare with the past at all.',
    lesson: L3,
  },
  {
    id: 'w1-ch1-q12',
    q: 'ts_delta(close, 5) bets that last week’s risers keep rising. What does -ts_delta(close, 5) bet?',
    options: ['Last week’s risers rise twice as fast', 'Last week’s risers fall back', 'Nothing changes', 'Big companies beat small ones'],
    answer: 1,
    explain: 'The minus sign flips every position. Stocks that rose now get negative values, so the alpha shorts them, betting they fall back.',
    lesson: L3,
  },
  {
    id: 'w1-ch1-q13',
    q: 'Why write down, in one sentence, the hypothesis behind an expression?',
    options: [
      'BRAIN will not run it otherwise',
      'It makes the expression shorter',
      'So that you can keep tweaking the numbers in it until the backtest result looks its very best',
      'If you can’t say what it bets on, a good test result is more likely luck',
    ],
    answer: 3,
    explain: 'A clear hypothesis gives a reason for the result. Without one you can’t tell a real effect from a pattern that happened by chance.',
    lesson: L3,
  },
  {
    id: 'w1-ch1-q14',
    q: 'A company announces a fire at its main factory. Where can an alpha first notice it?',
    options: [
      'In data that updates quickly, such as news or prices',
      'In the company’s yearly report, months later',
      'In fields that never change, such as the year it was founded',
      'In its industry label',
    ],
    answer: 0,
    explain: 'Events show up as changes in data. Fast data like news and prices changes first; a yearly report comes late, and data that never changes cannot show the event at all.',
    lesson: L3,
  },
  {
    id: 'w1-ch1-q15',
    q: 'Your alpha’s input data changed sharply today, but its positions stayed exactly the same. What does that suggest?',
    options: [
      'That is ideal: positions that stay steady whatever the data does are always best',
      'Its Sharpe must be high, because steady positions always mean low risk',
      'The alpha is not reacting to the information it is meant to use',
      'The new data must be wrong, because good data never changes this sharply',
    ],
    answer: 2,
    explain: 'New data ought to move the positions. If they ignore a big change in the input, the alpha is not really using it.',
    lesson: L3,
  },
  {
    id: 'w1-ch1-q16',
    q: 'An alpha scores Sharpe 2.1 with a 10-day window, but 0.3 with 9 days and 0.4 with 11 days. What is the best reading?',
    options: [
      'It is excellent: 10 days is clearly the right window, so keep it and submit',
      'It is fragile: the good result at exactly 10 days is probably luck',
      'Windows never matter',
      'Switch to a 9-day window instead, since nearby windows are always safer',
    ],
    answer: 1,
    explain: 'A real effect does not vanish when you nudge a setting by one day. A lone spike points to luck in the past data.',
    lesson: L4,
  },
  {
    id: 'w1-ch1-q17',
    q: 'You found an alpha on US stocks. Which extra result raises your trust in it most?',
    options: [
      'It also works on European stocks',
      'Its Sharpe rises when you tune the window to exactly 13 days',
      'Adding two more tuned numbers lifts its US Sharpe',
      'It uses five data fields instead of one',
    ],
    answer: 0,
    explain: 'An idea that works in another region is less likely to be a fluke of one market’s history. Tuning numbers on the same data only fits that data more tightly, and more fields prove nothing by themselves.',
    lesson: L4,
  },
  {
    id: 'w1-ch1-q18',
    q: 'Two alphas have the same backtest. Which is the better one to keep?',
    options: [
      'A long formula with many tuned numbers nobody can explain',
      'A short formula with an idea you can explain in a sentence',
      'Whichever uses more operators',
      'They are equally good',
    ],
    answer: 1,
    explain: 'With the same results, the simple, explainable one is less likely to be fitted to noise and easier to trust and improve.',
    lesson: L4,
  },
  {
    id: 'w1-ch1-q19',
    q: 'An alpha’s total profit peaked three years ago and has drifted down since. What does that suggest?',
    options: [
      'It is at its best now',
      'Profit history does not matter once an alpha has passed its checks',
      'It needs a longer formula with more tuned numbers to bring it back',
      'It may have stopped working, so check before relying on it',
    ],
    answer: 3,
    explain: 'A good alpha keeps setting new profit highs. A long slide from an old peak hints the effect has faded.',
    lesson: L4,
  },
  {
    id: 'w1-ch1-q20',
    q: 'In the alpha-finding loop, what comes right after writing the expression?',
    options: ['Submit it', 'Test it', 'Look at the data', 'Pick an idea'],
    answer: 1,
    explain: 'You test before you submit. Looking at data and picking an idea come before writing the expression.',
    lesson: L4,
  },
  {
    id: 'w1-ch1-q21',
    q: 'On BRAIN today a Delay 1 alpha needs Sharpe ≥ 1.25, along with other checks. Yours has Sharpe 1.1, and its fitness, turnover and correlation all pass. What happens?',
    options: [
      'It passes every check',
      'It fails on turnover',
      'It fails the Sharpe check, so improve it before submitting',
      'It fails on correlation',
    ],
    answer: 2,
    explain: '1.1 is below 1.25, so the Sharpe check fails even though the others pass. Every check has to pass.',
    lesson: L4,
  },
]

const longShort = {
  id: 'w1-ch1-c1',
  vars: {
    size: { min: 10000, max: 50000, step: 10000 },
    a: { min: -5, max: 5, step: 1 },
    b: { min: -5, max: 5, step: 1 },
  },
  facts: (v) => [
    { k: 'Long position in stock A', v: money(v.size) },
    { k: 'Short position in stock B', v: money(v.size) },
    { k: 'Stock A today', v: `${signed(v.a)}%` },
    { k: 'Stock B today', v: `${signed(v.b)}%` },
  ],
  setup: 'Today’s row of your alpha holds the same amount long in stock A and short in stock B.',
  ask: 'Profit or loss for the day?',
  profit: (v) => v.a > v.b,
  working: (v) => {
    const longPnl = (v.size * v.a) / 100
    const shortPnl = (-v.size * v.b) / 100
    const total = longPnl + shortPnl
    return (
      `Long A: ${money(v.size)} × ${signed(v.a)}% = ${signedMoney(longPnl)}. ` +
      `Short B gains when B falls: ${money(v.size)} × ${signed(-v.b)}% = ${signedMoney(shortPnl)}. ` +
      `Total ${signedMoney(total)}: a ${total > 0 ? 'profit' : 'loss'}. ` +
      'With equal money on each side, only whether A beat B matters.'
    )
  },
  // Net result as a share of the gross moves; 0 when the two moves are equal.
  margin: (v) => {
    const gross = Math.abs(v.a) + Math.abs(v.b)
    return gross === 0 ? 0 : Math.abs(v.a - v.b) / gross
  },
  h1: 'Use lesson 2, "Positions, day by day": what a long and a short position earn.',
  h2: 'With the same money long and short, the long earns stock A’s move and the short earns minus stock B’s move. It is a profit exactly when A did better than B.',
}

const readExpression = {
  id: 'w1-ch1-c2',
  vars: {
    flip: { min: 0, max: 1, step: 1 },
    past: { min: 40, max: 60, step: 5 },
    now: { min: 40, max: 60, step: 5 },
    move: { min: -3, max: 3, step: 1 },
  },
  expr: (v) => (v.flip ? '-ts_delta(close, 5)' : 'ts_delta(close, 5)'),
  value: (v) => (v.flip ? -(v.now - v.past) : v.now - v.past),
  facts: (v) => [
    { k: 'Alpha', v: readExpression.expr(v) },
    { k: 'Price 5 days ago', v: money(v.past) },
    { k: 'Price today', v: money(v.now) },
    { k: 'Price change tomorrow', v: `${signed(v.move)}%` },
  ],
  setup: 'The alpha’s value for a stock is its position: above zero buys the stock, below zero sells it short.',
  ask: 'Profit or loss on this stock tomorrow?',
  profit: (v) => Math.sign(readExpression.value(v)) * v.move > 0,
  working: (v) => {
    const value = readExpression.value(v)
    const diff = `${money(v.now)} − ${money(v.past)}`
    const calc = v.flip ? `−(${diff})` : diff
    const side = value > 0 ? 'buys (long)' : 'sells short'
    const gains = value > 0 ? 'a long gains when the price rises' : 'a short gains when the price falls'
    const won = Math.sign(value) * v.move > 0
    return (
      `${readExpression.expr(v)} = ${calc} = ${signedMoney(value)}, so the alpha ${side}. ` +
      `The price then moves ${signed(v.move)}%, and ${gains}: a ${won ? 'profit' : 'loss'}.`
    )
  },
  // A flat price or a flat next day leaves no clear answer, so those numbers are skipped.
  margin: (v) => (v.now !== v.past && v.move !== 0 ? 1 : 0),
  h1: 'Use lesson 3 to read the expression, and lesson 2 for what a positive or negative value means.',
  h2: 'Work out the sign of the expression today: positive means long, negative means short. A long gains if the price then rises; a short gains if it falls.',
}

export default {
  id: 'w1-ch1',
  world: 1,
  chapter: 1,
  title: 'Introduction to alpha design',
  book: { chapter: 1, page: 3 },
  lessons,
  bank,
  calls: [longShort, readExpression],
}

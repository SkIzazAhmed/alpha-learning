// World 1, Level 1: Chapter 1 of Finding Alphas (printed page 3).
// Written fresh from the chapter's ideas; no text from the book.

const money = (n) => `$${n.toLocaleString('en-US')}`
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
const signedMoney = (n) => (n > 0 ? `+${money(n)}` : n < 0 ? `−${money(-n)}` : '$0')

const L1 = 'w1-ch1-l1'
const L2 = 'w1-ch1-l2'
const L3 = 'w1-ch1-l3'
const L4 = 'w1-ch1-l4'

const lessons = [
  {
    id: L1,
    title: 'What an alpha is',
    notes: [
      'An alpha is a recipe for trading. It takes past data and turns it into a bet on how each stock will do next.',
      'You can look at one alpha in three ways. As code: a formula plus its settings. As a forecast: a number for each stock saying how well it should do. As an opinion: a reasoned view about why some stocks will beat others.',
      'These are one thing seen from three sides. A clear opinion can be written as a formula, and a formula gives a forecast.',
      'If markets are nearly efficient, why do alphas work? Prices only get to a fair level because someone trades on the gap. Traders acting on signals push prices there, and they are paid for doing it.',
      'On BRAIN, your alpha is an expression you type plus settings such as the universe of stocks.',
    ],
    example:
      'Opinion: "Firms whose sales are speeding up are still underpriced." Code: a formula that scores each firm by how fast its sales grew. Forecast: a higher score means you expect that stock to do better than the rest.',
    remember: 'An alpha is code, a forecast and an opinion at once.',
    activities: [
      {
        type: 'match',
        prompt: 'Match each view of an alpha to what it looks like.',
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
          'Because markets are never efficient at all',
          'Because prices reach a fair level only when traders act on signals, and those traders get paid',
          'Because BRAIN guarantees every alpha a profit',
        ],
        answer: 1,
        explain: 'Efficiency is not free. Someone has to trade on the gap between price and value to close it, and the profit from that trade is the alpha.',
      },
    ],
  },
  {
    id: L2,
    title: 'Positions, day by day',
    notes: [
      'Picture a big table. Each row is a day, each column a stock. Each cell says how much of that stock you hold that day.',
      'A positive number means you own the stock (long). A negative number means you sold it short, so you gain when it falls.',
      'Tomorrow’s row is a little different from today’s. Those differences are your trades.',
      'Your daily profit wobbles. Average profit divided by the size of the wobble is the information ratio. BRAIN shows a yearly version of it called Sharpe. Higher means steadier.',
      'Sharpe comes out best when each bet’s size follows its forecast: expect more, hold more.',
      'A formula and a program can always be turned into each other. On BRAIN you mostly write formulas.',
    ],
    example:
      'Day 1 you hold +$300 of stock A and −$300 of stock B. Day 2 the row says +$200 of A and −$400 of B. So on day 2 you sell $100 of A and short $100 more of B.',
    remember: 'An alpha is a table of positions; the changes are your trades.',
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
        q: 'Your alpha expects stock X to beat the average by twice as much as stock Y. For the best Sharpe, how should the positions compare?',
        options: ['Equal amounts of X and Y', 'About twice as much X as Y', 'Only X, none of Y'],
        answer: 1,
        explain: 'Sizing each bet to its forecast gives the steadiest profit. Equal sizes waste the stronger forecast; putting everything on X makes one stock’s luck decide your day.',
      },
    ],
  },
  {
    id: L3,
    title: 'Changes carry the signal',
    notes: [
      'Prices move when something happens: a product launch, a weak quarter, a new rule. The event shows up somewhere in the data.',
      'Data that never changes cannot tell you anything new. The information is in the change.',
      'So alphas measure change. Three easy ways: a difference (today minus last week), a ratio (today divided by last week), or any formula that grows when your idea gets stronger.',
      'When the data moves, the alpha’s positions should move with it.',
      'Every expression should state a hypothesis you can say in one sentence. If you can’t say what it bets on, you are guessing.',
      'On BRAIN today, ts_delay(x, d) gives a past value and ts_delta(x, d) gives the change over d days.',
    ],
    example:
      'ts_delta(close, 5) is today’s price minus the price five days ago. Its hypothesis: last week’s risers keep rising. Put a minus sign in front and the hypothesis flips: last week’s risers fall back.',
    remember: 'Information lives in changes; each expression states one hypothesis.',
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
      { type: 'sim', lab: 'build-alpha', task: 'Build a complete four-part alpha' },
    ],
  },
  {
    id: L4,
    title: 'What makes a good alpha',
    notes: [
      'Finding alphas is a loop: look at the data, pick a change, write it as positions, test, submit if good. Then go round again.',
      'Testing is where you judge quality. First: is it robust? Nudge a setting, like 5 days to 6. A real effect barely moves; if a tiny tweak breaks it, the good result was luck.',
      'Does it work beyond where you found it, in other groups of stocks and in other countries?',
      'Is it still earning? Its total profit should have reached a new high recently.',
      'Is it simple? A short idea in clean code has fewer ways to fool you. It also needs a good Sharpe on past data.',
      'BRAIN today checks every Delay 1 submission: Sharpe ≥ 1.25, fitness ≥ 1.0, turnover 1–70%, correlation below 0.7 with your other alphas. The 2015 book’s WebSim used different numbers.',
    ],
    example:
      'Your alpha uses a 10-day window and scores Sharpe 1.6. With 9 days it falls to 0.4, with 11 days to 0.5. That lone spike at 10 is a warning: the alpha is fragile.',
    remember: 'Robust, works elsewhere, still earning, simple. Test, submit, repeat.',
    activities: [
      {
        type: 'order',
        prompt: 'Put the alpha-finding loop in order.',
        steps: [
          'Look at the data you have',
          'Pick a change you think moves prices',
          'Write it as an expression that sets positions',
          'Test it on past data',
          'Submit it if the results are good',
        ],
        explain: 'You start from data, form an idea about a change, turn the idea into positions, and only then test. Submitting comes last, and then the loop starts again.',
      },
      {
        type: 'mcq',
        q: 'Which alpha is most likely to keep working?',
        options: [
          'Sharpe 2.0, but only with a window of exactly 7 days',
          'Sharpe 1.5, about the same for 5 to 10 days, and it works in Europe too',
          'Sharpe 1.8 from a formula with twelve tuned numbers',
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
    options: ['The stock’s price tomorrow', 'A forecast of how well the stock should do', 'The size of the company', 'A random score'],
    answer: 1,
    explain: 'An alpha is a forecast. A higher number means you expect that stock to do better, so you hold more of it.',
    lesson: L1,
  },
  {
    id: 'w1-ch1-q02',
    q: 'A friend says: "Companies that keep cutting costs end up beating their rivals." In alpha terms, what is this?',
    options: ['A finished alpha ready to submit', 'A backtest result', 'An opinion that could be written as a formula', 'A trading cost'],
    answer: 2,
    explain: 'It is the opinion view of an alpha. To use it you still write it as a formula, which gives a forecast for each stock, and then test it.',
    lesson: L1,
  },
  {
    id: 'w1-ch1-q03',
    q: 'If markets are close to efficient, why can alphas exist at all?',
    options: [
      'Prices reach a fair level only because traders act on signals, and those traders get paid',
      'Markets are never efficient, so any idea works',
      'Alphas only trade when markets are closed',
      'BRAIN pays a fixed reward for every alpha',
    ],
    answer: 0,
    explain: 'Something has to move prices to fair value. Traders acting on signals do that, and their profit is the alpha.',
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
    options: ['You own $2,000 of it', 'You are short $2,000 of it and gain if it falls', 'You lost $2,000 on it', 'You will buy it tomorrow'],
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
    q: 'Your alpha expects stock X to beat the average by 2% and stock Y by 1%. For the best Sharpe, how should you size them?',
    options: ['Equal amounts of each', 'More Y than X', 'About twice as much X as Y', 'Only X'],
    answer: 2,
    explain: 'Positions that follow the forecast give the steadiest profit. X’s forecast is twice Y’s, so X gets about twice the money.',
    lesson: L2,
  },
  {
    id: 'w1-ch1-q09',
    q: 'A teammate wrote an idea as a long program. You wrote the same idea as a short formula. What is true?',
    options: [
      'Programs always beat formulas',
      'They can express the same alpha; one can be turned into the other',
      'Formulas cannot use past data',
      'Only programs can be tested',
    ],
    answer: 1,
    explain: 'Formulas and programs are two ways to write the same thing. On BRAIN you usually write the formula.',
    lesson: L2,
  },
  {
    id: 'w1-ch1-q10',
    q: 'A data field for a stock has not changed in five years, while its price jumped around. Can that field explain the price moves?',
    options: [
      'Yes, steady data is the most reliable',
      'Only if you rank it',
      'No: something that never changed cannot explain changes',
      'Only for large companies',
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
      'It lowers trading costs',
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
      'As a change in some data, such as news or prices',
      'In the company’s name',
      'Nowhere: events never reach data',
      'Only in next year’s annual report',
    ],
    answer: 0,
    explain: 'Events in the world show up as changes in data. An alpha reacts to those changes.',
    lesson: L3,
  },
  {
    id: 'w1-ch1-q15',
    q: 'Your alpha’s input data changed sharply today, but its positions stayed exactly the same. What does that suggest?',
    options: [
      'That is ideal: steady positions are always best',
      'Sharpe must be high',
      'The alpha is not reacting to the information it is meant to use',
      'The data must be wrong',
    ],
    answer: 2,
    explain: 'New data ought to move the positions. If they ignore a big change in the input, the alpha is not really using it.',
    lesson: L3,
  },
  {
    id: 'w1-ch1-q16',
    q: 'An alpha scores Sharpe 2.1 with a 10-day window, but 0.3 with 9 days and 0.4 with 11 days. What is the best reading?',
    options: [
      'It is excellent: keep 10 days',
      'It is fragile: the good result at exactly 10 days is probably luck',
      'Windows never matter',
      'Switch to 9 days',
    ],
    answer: 1,
    explain: 'A real effect does not vanish when you nudge a setting by one day. A lone spike points to luck in the past data.',
    lesson: L4,
  },
  {
    id: 'w1-ch1-q17',
    q: 'You found an alpha on US stocks. Which extra result raises your trust in it most?',
    options: ['It also works on European stocks', 'Its formula is longer', 'It uses more data fields', 'You found it quickly'],
    answer: 0,
    explain: 'An idea that works in another region is less likely to be a fluke of one market’s history.',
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
      'Profit history does not matter',
      'It needs a longer formula',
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

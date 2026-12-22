// World 1, Level 2: Chapter 2 of Finding Alphas (printed page 7).
// Written fresh from the chapter's ideas; no text from the book.

const money = (n) => `$${n.toLocaleString('en-US')}`
const signedMoney = (n) => (n > 0 ? `+${money(n)}` : n < 0 ? `−${money(-n)}` : '$0')

const L1 = 'w1-ch2-l1'
const L2 = 'w1-ch2-l2'
const L3 = 'w1-ch2-l3'
const L4 = 'w1-ch2-l4'

// Same made-up companies as Chapter 1: Stride (shoes) and Volt (phones).
const lessons = [
  {
    id: L1,
    title: 'Where alphas come from',
    notes: [
      'A big pension fund plans to buy $500 million of Volt over a month. It cares about Volt’s next ten years, so paying a bit more each day doesn’t bother it.',
      'Its steady buying nudges Volt up day after day. A short-term trader who spots it can guess tomorrow’s nudge.',
      'On Monday the trader buys, betting the fund keeps going. Wednesday the fund hits its target and stops. Volt slips and the trader loses.',
      'So the trader never held a sure thing, only a reasoned forecast. That is an alpha; trading on such forecasts is quant trading, and calling it “arbitrage” oversells it.',
      'Most weeks the guess pays, because the two want different things and each sees only part of the picture. That mismatch leaves patterns to find.',
      'Prices also answer to news, rates, new rules and technology. Know what else moves a stock before trusting a pattern in it.',
    ],
    example:
      'When a stock joins a big index, most funds that track the index buy it around the same day, whatever the price. Traders who know the date can predict that rush of buying.',
    remember: 'Players with different goals leave patterns in prices. An alpha predicts from them, and it can be wrong.',
    activities: [
      {
        type: 'match',
        prompt: 'Match each part of the Volt story to its role.',
        pairs: [
          ['Pension fund buying Volt for ten years', 'Doesn’t mind paying a bit more today'],
          ['Short-term trader', 'Watches who is buying and selling right now'],
          ['Alpha', 'Forecasts the price from the pattern'],
          ['Quant trading', 'Turning the predictions into money'],
        ],
        explain: 'The fund and the trader want different things, and the fund’s steady buying is the pattern. The alpha forecasts prices from it; quant trading is acting on those predictions.',
      },
      {
        type: 'mcq',
        q: 'People call quant trading “statistical arbitrage”. Which part of that name is misleading?',
        options: [
          '“Statistical”: alphas never use statistics, so the word has no place in the name',
          '“Arbitrage”: an alpha is a prediction that can fail, not a risk-free profit',
          'Neither part: once an alpha has passed its statistical tests, its profit is risk-free',
        ],
        answer: 1,
        explain: 'Arbitrage means a riskless profit. An alpha is a forecast, and forecasts can be wrong, so quant trading always carries risk. Statistics can help build alphas, but that does not remove the risk.',
      },
      {
        type: 'mcq',
        q: 'Every March a university fund sells some of its shares to pay for the year’s scholarships, whatever prices are doing. What does that mean for a short-term trader?',
        options: [
          'The fund must know something bad, so those prices will fall for good',
          'Its selling arrives around the same time each year, so a dip can be forecast, though it may not come exactly on time',
          'Nothing, because a fund selling for its own reasons can’t move prices',
        ],
        answer: 1,
        explain: 'The fund sells for its own needs, not because of the price, and it does so at a known time. That leaves a pattern a trader can forecast. It is still a forecast: the selling can come early, late or smaller than expected.',
      },
    ],
  },
  {
    id: L2,
    title: 'Data in, prediction out',
    notes: [
      'One morning your Volt alpha bets big. Its feed says Volt traded 40 million shares; a normal day is 4 million.',
      'The alpha doesn’t forecast Volt’s price itself. It scores Volt against other phone makers, because news that hits them all cancels out and leaves a smaller move to call.',
      'That huge volume pushed Volt’s score to the top. But nothing had happened: the supplier changed its file layout and an extra zero crept in.',
      'The alpha only knows what its data tells it. One wild value, and the whole bet is wrong. Check for jumps, changed formats and missing days before it runs.',
      'Was it a good alpha before that day? Ask what it earned for the risk it took, not how often it was right or how small its errors were.',
    ],
    example:
      'Alpha A’s forecasts land closer to the real moves on average, but its few big misses come on the days it bet the most. Alpha B is a little less accurate, makes more money over the year and swings no more. A trading firm keeps B: it wants profit without extra risk, not a small error score.',
    remember: 'Check the data going in, predict stocks against their peers, and judge the output by what it earns for its risk.',
    activities: [
      {
        type: 'order',
        prompt: 'Put your alpha’s daily run in order.',
        steps: [
          'Load prices and volume',
          'Check the data for jumps and format changes',
          'Run the alpha on the checked data',
          'Get a score for each stock against similar stocks',
          'Trade on the scores',
        ],
        explain: 'Data comes first, and it is checked before the alpha sees it, so one bad value cannot wreck the bets. The alpha’s output is a score that ranks each stock against its peers, and only then do you trade.',
      },
      {
        type: 'mcq',
        q: 'Why do many stock alphas predict how a stock does compared with similar stocks, rather than its exact price?',
        options: [
          'Exact prices are kept secret',
          'Relative predictions can never be wrong, because the shared moves always cancel out exactly',
          'Moves that hit all similar stocks cancel out, leaving a smaller part to predict',
        ],
        answer: 2,
        explain: 'A rate change or an industry headline moves every phone stock together. Comparing Volt with its peers removes that shared move and leaves the part your alpha can actually forecast. Relative predictions can still be wrong.',
      },
    ],
  },
  {
    id: L3,
    title: 'Reading backtests honestly',
    notes: [
      'You test a Stride idea with every window from 1 to 200 days on eight years of past data. The 37-day version shows Sharpe 2.4. Exciting?',
      'You tried 199 others. With that many tries, some were bound to look great by luck. A score means little until you count your tries.',
      'So keep the latest two years out of the search, then run the 37-day version on them. The searched years (in-sample) always flatter it; the held-back years (out-of-sample) show if it is real.',
      'Hindsight fools you too. You picked shoe stocks to test because you know Stride boomed after 2018. A researcher in 2015 had no reason to look at shoes at all.',
      'Backtests are still worth running: they show how an idea would have behaved. Just read them honestly.',
      'No single number makes an alpha good. How it was found and how it will be used matter too.',
    ],
    example:
      'A classmate shows you a backtest with Sharpe 3. Your first question is not “which settings?” but “how many versions did you try before this one?”',
    remember: 'Count your tries, test on data you never tuned on, and don’t trust hindsight.',
    activities: [
      { type: 'sim', lab: 'overfit', task: 'Run the backtests once with 3 or fewer variations and once with 50 or more' },
      {
        type: 'mcq',
        q: 'You tried 150 versions of an idea and kept the best one. Its in-sample Sharpe is 2.2. What should you do before trusting it?',
        options: [
          'Submit it straight away',
          'Try 150 more versions to be sure',
          'Test it on data that none of the 150 tries ever used',
          'Switch to the second-best version',
        ],
        answer: 2,
        explain: 'The best of many tries is partly luck. Only data the search never saw can show whether the effect is real. More tries add more luck, and the runner-up has the same problem.',
      },
    ],
  },
  {
    id: L4,
    title: 'Birth and death of an alpha',
    notes: [
      '2024: Maya’s alpha buys Volt on each launch day and sells a week later. This year it earns nothing. Why?',
      '2019: only Maya trades it. Volt climbs about 4% in the week after launch, and she keeps nearly all of it.',
      '2021: the climb keeps showing up, so other funds test it on years of data, believe it and join.',
      '2022: five funds share one climb, and some buy before launch to get in first. Much of the climb now comes before Maya buys; what is left is smaller and swings more.',
      '2024: early buyers lift the price before launch day, so nothing is left once Maya buys. They sell just after, and Volt now dips: a fresh pattern for someone new.',
      'Testing on ten years mixes live years with dead ones; one year proves little. Weigh both.',
      'Maya’s next move: not reviving 2019, but hunting for what pays today.',
    ],
    example:
      'Your alpha earns $1,000 a day while you trade it alone. Four copycats arrive and the same gain is shared five ways: $200 a day each.',
    remember: 'Once a pattern looks proven, copycats share it until it is gone, and their own trading starts the next one.',
    activities: [
      {
        type: 'order',
        prompt: 'Put the story of Maya’s launch-week alpha in order.',
        steps: [
          'Maya alone profits from Volt’s launch-week climb',
          'Launch after launch, the climb holds up in the data',
          'Other funds test it, believe it and join in',
          'Buyers rush in early, so the climb shrinks and her weeks bounce around',
          'Launch week has nothing left to earn',
          'A dip after launch appears for someone new',
        ],
        explain: 'Other funds only join once the data makes the climb believable. Sharing it and buying early wears it away, and their selling after launch is a new pattern for the next alpha.',
      },
      {
        type: 'mcq',
        q: 'Maya can test her launch-week alpha on 2 years or on 15 years of history. What is the trade-off?',
        options: [
          'More years add confidence, but early years may show a pattern that has since faded',
          'More years are always better, with no downside',
          'Fewer years are always better, because only recent data counts and older years add nothing',
        ],
        answer: 0,
        explain: 'Each extra year is more evidence, but alphas fade as money chases them, so old years can describe a market that no longer exists. You have to balance the two.',
      },
    ],
  },
]

const bank = [
  {
    id: 'w1-ch2-q01',
    q: 'A long-term fund buys a stock slowly over a month and doesn’t mind paying a bit more each day. How can this lead to an alpha?',
    options: [
      'It makes the stock risk-free to own',
      'Its steady buying pushes the price one way, and others can predict that',
      'It stops the price from moving at all until the fund has finished buying',
      'It proves that long-term funds always lose money when they buy slowly over a month',
    ],
    answer: 1,
    explain: 'Day after day of buying pushes the price the same way. A trader who sees that can predict the next push. Patterns left by players with different goals are where alphas come from.',
    lesson: L1,
  },
  {
    id: 'w1-ch2-q02',
    q: 'Which description of an alpha fits this chapter best?',
    options: [
      'A guaranteed profit from a price gap between two markets',
      'Any trade that a computer makes on its own',
      'A report on one company’s accounts and its future',
      'A forecast of prices, which can be wrong',
    ],
    answer: 3,
    explain: 'An alpha is a forecast. A guaranteed profit would be pure arbitrage, which an alpha is not. A computer can make trades without any prediction behind them.',
    lesson: L1,
  },
  {
    id: 'w1-ch2-q03',
    q: 'A friend says his alpha “can’t lose, because it’s statistical arbitrage”. What is wrong with that?',
    options: [
      'His alpha is a forecast, and forecasts can fail, whatever the name says',
      'Nothing: once a backtest has passed, a statistical arbitrage alpha is free of any risk',
      'Statistical arbitrage only works on bonds',
      'It can only lose if nobody else trades it',
    ],
    answer: 0,
    explain: 'The word “arbitrage” suggests a riskless profit, but alphas are forecasts that can be wrong. Good statistics in the past never remove that risk.',
    lesson: L1,
  },
  {
    id: 'w1-ch2-q04',
    q: 'A pension fund and a short-term trader both trade Volt this week. How can both be satisfied?',
    options: [
      'They must have exactly the same information',
      'One of them is losing on purpose',
      'The fund cares about the long run and the trader about this week, so each gets what it wants',
      'Neither can be satisfied: in every trade one side must lose, so one of them always regrets it',
    ],
    answer: 2,
    explain: 'They want different things. The fund cares about the long run, the trader about short-term buying and selling, so both can get what they came for. Their different goals are what leave patterns.',
    lesson: L1,
  },
  {
    id: 'w1-ch2-q05',
    q: 'You found a pattern in Stride’s price. What extra knowledge helps most before you trust it?',
    options: [
      'Nothing more: if a pattern showed up once in the data, that alone is enough to trust it',
      'What else moves Stride, such as interest rates, new rules or new technology',
      'Only how many people follow Stride online, since popular shoes always sell',
      'Only which weekday the pattern started',
    ],
    answer: 1,
    explain: 'Prices answer to many outside forces. Knowing them tells you whether the pattern has a real cause or could be swamped by something else.',
    lesson: L1,
  },
  {
    id: 'w1-ch2-q06',
    q: 'On a quiet day, Volt’s volume feed suddenly shows ten times its normal figure. What should you check first?',
    options: [
      'How much more Volt to buy before others notice',
      'Whether to switch the alpha to a longer window so the jump is smoothed away',
      'Nothing: the feed comes from a paid data supplier, so every figure in it must be right',
      'Whether the figure is an error, such as an extra digit after a file-format change',
    ],
    answer: 3,
    explain: 'A huge jump on a quiet day is a classic sign of bad data. Check it before the alpha bets on it; one wrong value can steer the whole bet.',
    lesson: L2,
  },
  {
    id: 'w1-ch2-q07',
    q: 'Rates jump and every phone stock falls 3%. Your alpha scores Volt only against other phone makers. Why does that help?',
    options: [
      'The shared 3% fall cancels out, leaving how Volt did against its peers',
      'It means the alpha can never lose money, because the whole industry moves together',
      'It makes Volt’s own price move bigger, so the alpha can bet more on it',
      'It ignores Volt completely',
    ],
    answer: 0,
    explain: 'News that moves a whole industry is hard to forecast. Comparing a stock with its peers removes that shared move and leaves a smaller, more predictable part.',
    lesson: L2,
  },
  {
    id: 'w1-ch2-q08',
    q: 'Which order shows what an alpha does?',
    options: [
      'Prediction → data → alpha',
      'Data → alpha → prediction',
      'Alpha → prediction → data',
      'Data → prediction → alpha',
    ],
    answer: 1,
    explain: 'The alpha takes data in, such as prices and volume, and gives a prediction out.',
    lesson: L2,
  },
  {
    id: 'w1-ch2-q09',
    q: 'One value in your data sits far away from all the others because of a typing mistake. What can it do to your model?',
    options: [
      'Nothing: one wrong value among thousands can’t matter',
      'Make the model better by adding some useful variety to the data',
      'Pull the output far off and spoil its predictions',
      'Make the backtest more honest by showing a rare real event',
    ],
    answer: 2,
    explain: 'A single extreme value can drag a model a long way, just as the extra zero in Volt’s volume pushed the alpha into a big, pointless bet.',
    lesson: L2,
  },
  {
    id: 'w1-ch2-q10',
    q: 'Your alpha is right on 7 of 10 days. Each right day earns $100; each wrong day loses $400. What happened over the 10 days?',
    options: [
      'A profit, because it was right on most days',
      'Break-even',
      'You can’t tell without the Sharpe',
      'A loss: $700 earned, $1,200 lost',
    ],
    answer: 3,
    explain: '7 × $100 = $700 earned and 3 × $400 = $1,200 lost, so it lost $500. Being right often is not the same as making money.',
    lesson: L2,
  },
  {
    id: 'w1-ch2-q11',
    q: 'Model A has the smaller average error in predicting moves. Model B makes more money once its misses are counted, and its results swing no more than A’s. Which would a trading firm keep?',
    options: [
      'B, because the firm wants profit without extra risk, not a small error',
      'A, because a smaller error is always the goal',
      'Neither: a model must have zero error',
      'Whichever was built first',
    ],
    answer: 0,
    explain: 'A firm wants a stream of profit and a handle on its risk. B gives more profit for the same risk. An error score is only loosely tied to either: a model can be close on average yet lose big on its misses.',
    lesson: L2,
  },
  {
    id: 'w1-ch2-q12',
    q: 'You test 200 windows of an idea and keep the best, with Sharpe 2.4. Why be careful?',
    options: [
      'Sharpe 2.4 is too low to matter',
      'With 200 tries, some look great by luck, so the best may be a fluke',
      'Windows have no effect on results, so the best one is as good as any other',
      'Sharpe cannot be measured properly once you have tested that many different windows',
    ],
    answer: 1,
    explain: 'The more versions you try, the more likely one looks brilliant by chance. Judge the winner knowing how many tries it took.',
    lesson: L3,
  },
  {
    id: 'w1-ch2-q13',
    q: 'What is out-of-sample data?',
    options: [
      'The data you tuned the alpha on',
      'Data with all errors removed',
      'Data the alpha was never tuned or chosen on',
      'Any data older than ten years',
    ],
    answer: 2,
    explain: 'Out-of-sample means data the search never touched. In-sample is the data you tuned on, which is why a good in-sample result proves less.',
    lesson: L3,
  },
  {
    id: 'w1-ch2-q14',
    q: 'Your alpha does very well in-sample. What does that guarantee about new data?',
    options: [
      'It will do just as well',
      'It will do even better',
      'It will certainly do worse',
      'Nothing: it still has to prove itself on data it never saw',
    ],
    answer: 3,
    explain: 'In-sample results are where you looked hardest, so they flatter the alpha. They neither promise success nor doom it; only new data can tell.',
    lesson: L3,
  },
  {
    id: 'w1-ch2-q15',
    q: 'A friend’s backtest shows shoe stocks paid hugely from 2015 on. He says anyone could have found that in 2015. What is the flaw?',
    options: [
      'He only looked at shoes because he knows they boomed; in 2015 nobody knew that',
      'Shoe stocks could not be traded in 2015',
      'Backtests never work on shoe stocks',
      'There is no flaw: shoe stocks were cheap and popular, so the boom was easy to see in 2015',
    ],
    answer: 0,
    explain: 'Knowing how things turned out steers what you choose to test. A researcher in 2015 had no such clue, so the idea was far harder to find than it looks now.',
    lesson: L3,
  },
  {
    id: 'w1-ch2-q16',
    q: 'Which habit best protects you from mistaking luck for a real alpha?',
    options: [
      'Keep only the best result and forget the rest',
      'Write down every version you try and judge the winner against that count',
      'Keep trying versions until one passes',
      'Move the test dates until the result looks good',
    ],
    answer: 1,
    explain: 'Keeping count tells you how much luck the winner could contain. The other habits all hide the number of tries, which makes a fluke look real.',
    lesson: L3,
  },
  {
    id: 'w1-ch2-q17',
    q: 'If backtests can fool you, why run them at all?',
    options: [
      'They prove what will happen next',
      'They never fool a careful person',
      'They show how an idea would have behaved, which is useful when read honestly',
      'They are the only way to find typing mistakes and missing days in your data before trading',
    ],
    answer: 2,
    explain: 'A backtest is a window into the past and into the idea. It cannot promise the future, so read it with your number of tries and hindsight in mind.',
    lesson: L3,
  },
  {
    id: 'w1-ch2-q18',
    q: 'A pattern has made money for years and is now widely known. What usually happens next?',
    options: [
      'Others join in and share it, so it gets smaller and bumpier and may vanish',
      'It earns more as more people trade it, since more buyers push prices up further',
      'Nothing: a pattern that has worked for years has proved itself and will keep paying',
      'It becomes risk-free',
    ],
    answer: 0,
    explain: 'Everyone trading it shares the same profit, and their early trading wears the pattern down until it fades.',
    lesson: L4,
  },
  {
    id: 'w1-ch2-q19',
    q: 'An alpha made about $900 a day when you alone traded it. Two more funds now trade it, and the three of you share the same daily profit equally. About how much is your slice?',
    options: ['$900', '$450', '$2,700', '$300'],
    answer: 3,
    explain: 'The gain does not grow with more traders. Three funds share $900, so each gets about $900 ÷ 3 = $300.',
    lesson: L4,
  },
  {
    id: 'w1-ch2-q20',
    q: 'A crowded alpha finally stops working. What often happens next?',
    options: [
      'The market runs out of patterns for good',
      'The crowd’s trading leaves new patterns, so new alphas appear',
      'Every other alpha stops at the same time',
      'Prices stop moving',
    ],
    answer: 1,
    explain: 'The money that killed the old pattern trades in its own ways, and that leaves new patterns behind. Alphas are born and die in a cycle.',
    lesson: L4,
  },
  {
    id: 'w1-ch2-q21',
    q: 'A teammate tests a crowded alpha on 20 years and says: “More years, more proof.” What does that miss?',
    options: [
      'Nothing: every extra year of data adds proof, so twenty years is always better than ten',
      'Old data is always full of errors',
      'The early years may come from before it was crowded, so they say little about today',
      'Twenty years is too long to backtest at all',
    ],
    answer: 2,
    explain: 'There is a tension. Extra years are extra evidence, but alphas fade over time, so the oldest years may not describe today’s market.',
    lesson: L4,
  },
  {
    id: 'w1-ch2-q22',
    q: 'Why does money usually pour into a pattern only after it has been strong and steady for a while?',
    options: [
      'Only then can statistics show it is probably real',
      'Funds are not allowed to trade a pattern until it is a year old',
      'New patterns are free to trade, so no fund bothers with them',
      'Old patterns can never fade, so funds wait for those instead',
    ],
    answer: 0,
    explain: 'A short or weak pattern could be luck. Once it has held long enough to pass statistical checks, more traders trust it and put money behind it.',
    lesson: L4,
  },
  {
    id: 'w1-ch2-q23',
    q: 'An alpha that worked well in 2010 has faded. What is the researcher’s job now?',
    options: [
      'Keep trading the old one; it will surely come back',
      'Give up, since every pattern is now gone',
      'Rerun the 2010 version with more decimal places',
      'Find patterns that matter today, using the data and tools available today',
    ],
    answer: 3,
    explain: 'Alphas change with the market. The task is always to find what works now, within the data and tools you actually have.',
    lesson: L4,
  },
]

// Everyone trading the same idea splits one fixed daily profit equally.
const crowdedPie = {
  id: 'w1-ch2-c1',
  vars: {
    pie: { min: 60000, max: 240000, step: 60000 },
    others: { min: 1, max: 5, step: 1 },
    cost: { min: 10000, max: 60000, step: 5000 },
  },
  share: (v) => v.pie / (v.others + 1),
  facts: (v) => [
    { k: 'Profit the idea makes per day, shared by all who trade it', v: money(v.pie) },
    { k: 'Other funds now trading the same idea', v: `${v.others}` },
    { k: 'Your cost of running the alpha per day', v: money(v.cost) },
  ],
  setup: 'Your alpha’s idea makes a fixed amount a day, and everyone trading it splits that amount equally. Running it costs you a fixed amount each day.',
  ask: 'Profit or loss for you today?',
  profit: (v) => crowdedPie.share(v) > v.cost,
  working: (v) => {
    const n = v.others + 1
    const share = crowdedPie.share(v)
    const net = share - v.cost
    return (
      `You and ${v.others} other fund${v.others > 1 ? 's' : ''} make ${n} sharing ${money(v.pie)}: ` +
      `${money(v.pie)} ÷ ${n} = ${money(share)} each. ` +
      `${money(share)} − ${money(v.cost)} cost = ${signedMoney(net)}: a ${net > 0 ? 'profit' : 'loss'}.`
    )
  },
  // Net result as a share of the cost; 0 when the slice exactly covers the cost.
  margin: (v) => Math.abs(crowdedPie.share(v) - v.cost) / v.cost,
  h1: 'Use lesson 4, "Birth and death of an alpha": what happens to your share when more funds trade the same idea.',
  h2: 'Count everyone trading the idea, you included, and divide the daily profit by that number. If your slice is bigger than your daily cost, it is a profit.',
}

// Being right often is not the same as making money.
const hitRate = {
  id: 'w1-ch2-c2',
  vars: {
    right: { min: 3, max: 8, step: 1 },
    win: { min: 100, max: 500, step: 100 },
    lose: { min: 100, max: 500, step: 100 },
  },
  facts: (v) => [
    { k: 'Days the prediction was right (of 10)', v: `${v.right}` },
    { k: 'Earned on each right day', v: money(v.win) },
    { k: 'Lost on each wrong day', v: money(v.lose) },
  ],
  setup: 'Over 10 trading days your alpha’s prediction was right on some days and wrong on the rest.',
  ask: 'Profit or loss over the 10 days?',
  profit: (v) => v.right * v.win > (10 - v.right) * v.lose,
  working: (v) => {
    const wrong = 10 - v.right
    const earned = v.right * v.win
    const lost = wrong * v.lose
    const net = earned - lost
    return (
      `Right days: ${v.right} × ${money(v.win)} = ${money(earned)}. ` +
      `Wrong days: ${wrong} × ${money(v.lose)} = ${money(lost)}. ` +
      `Total ${signedMoney(net)}: a ${net > 0 ? 'profit' : 'loss'}. What counts is the money, not how often it was right.`
    )
  },
  // Net result as a share of all the money that changed hands; 0 at break-even.
  margin: (v) => {
    const earned = v.right * v.win
    const lost = (10 - v.right) * v.lose
    return Math.abs(earned - lost) / (earned + lost)
  },
  h1: 'Use lesson 2, "Data in, prediction out": judge a prediction by what it earns for the risk it takes.',
  h2: 'Multiply the right days by what each one earned, and the wrong days by what each one lost. It is a profit if the first total is bigger.',
}

export default {
  id: 'w1-ch2',
  world: 1,
  chapter: 2,
  title: 'Alpha genesis: an alpha’s life cycle',
  book: { chapter: 2, page: 7 },
  lessons,
  bank,
  calls: [crowdedPie, hitRate],
}

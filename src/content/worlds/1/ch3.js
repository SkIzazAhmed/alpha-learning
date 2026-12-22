// World 1, Level 3: Chapter 3 of Finding Alphas (printed page 13).
// Written fresh from the chapter's ideas; no text from the book.

const money = (n) => `$${n.toLocaleString('en-US')}`
const signedMoney = (n) => (n > 0 ? `+${money(n)}` : n < 0 ? `−${money(-n)}` : '$0')

const L1 = 'w1-ch3-l1'
const L2 = 'w1-ch3-l2'
const L3 = 'w1-ch3-l3'
const L4 = 'w1-ch3-l4'

// Stride (shoes) and Volt (phones) carry over from Chapters 1 and 2.
// New made-up companies here: Kettle (tea cafés), Orbit (satellites), Kite (bicycles).
const lessons = [
  {
    id: L1,
    title: 'Every rule breaks one day',
    notes: [
      'March. Your Stride-orders alpha made money for nine years. Now it has lost three months running. Keep it, fix it or drop it?',
      'The tempting answer is “nine good years can’t be wrong.” But those years never made the alpha certain. They made it a good bet that it was catching something.',
      'A market is millions of people whose habits keep shifting. A one-line formula follows one slice of that, and the slice can move without warning.',
      'So the honest view, even in year one, was: this alpha will fail someday, and I don’t know when.',
      'Seen that way, March isn’t a shock to argue with. It is a question with an answer: is this the failure I should have been ready for, or a normal bad patch?',
      'The rest of this level is about answering that question well.',
    ],
    example:
      'Thirty Fridays of biryani made “Friday means biryani” a good bet, not a promise. When week 31 brings dal, you don’t call the rule useless. You just stop counting on it.',
    remember: 'However long an alpha has worked, treat it as a good bet, not a sure thing, and be ready for the day it stops.',
    activities: [
      {
        type: 'mcq',
        q: 'Your alpha made money nine years in a row. Which statement is fair?',
        options: [
          'It is probably catching something real, but it can still fail',
          'Nine straight years prove it works, so you no longer need to watch it closely',
          'It is surely luck, because no alpha lasts that long',
        ],
        answer: 0,
        explain: 'A long record is good evidence, which is why the alpha is worth running. It is still not a promise, so you keep watching it.',
      },
      {
        type: 'mcq',
        q: 'After nine good years your alpha loses three months in a row. What is the most useful first question?',
        options: [
          'How can I tune the numbers until the last three months look good again?',
          'Is this a normal bad patch, or more than I should expect?',
          'Which alpha can I copy instead?',
        ],
        answer: 1,
        explain: 'Losing months happen to every alpha. The useful question is whether this one is out of line. Tuning the numbers to fix three months only fits the past, and an untested copy is a guess.',
      },
    ],
  },
  {
    id: L2,
    title: 'Spotting a broken alpha',
    notes: [
      'Your Stride-orders alpha’s profit line has climbed for four years, with dips. Its worst slide from a high: $5,000.',
      'Today it sits $12,000 under its high. A fall from a high point to the low after it is a drawdown, and this one is more than twice the old worst.',
      'Is $12,000 bad? Only against this alpha. For a wilder one that dips $15,000 yearly, it would be routine.',
      'You dig in. It used to win the week after Stride posts orders; this spring it loses those weeks. Its last six months also earn far less per unit of swing (a lower Sharpe) than ever before.',
      'One clue could be luck. Together they say: this is not the alpha you tested.',
      'This check is old. Early trend traders sold a stock once it slipped a fixed distance under its peak. Now that exit is used on an alpha’s profit line.',
    ],
    example:
      'Two alphas each lose $3,000 this month. Alpha A has often dropped $4,000 before and recovered. Alpha B never fell more than $1,000 in five years. Same loss, but only B is outside its normal range.',
    remember: 'Judge a slide against the alpha’s own past. When several clues pile up at once, it may be broken.',
    activities: [
      { type: 'sim', lab: 'drawdown', task: 'Guess the drawdown within a quarter of its true size' },
      {
        type: 'mcq',
        q: 'An alpha’s profit line peaked at $40,000 and is now at $31,000. Its worst fall in the past was $3,000. What should you think?',
        options: [
          'Nothing: the line is still above zero',
          'A $31,000 drawdown, so it has failed completely',
          'A $9,000 drawdown, three times its worst: it may be broken',
        ],
        answer: 2,
        explain: 'A drawdown is measured from the high point: $40,000 − $31,000 = $9,000. Being above zero doesn’t matter; what matters is that the fall is far outside what this alpha has done before.',
      },
    ],
  },
  {
    id: L3,
    title: 'Decide the exit on a calm day',
    notes: [
      'Asha’s Volt alpha is $7,000 below its high. Her gut says: “My idea is right. Give it time.”',
      'Then she opens the note she wrote on launch day: “If this ever falls $6,000 below its best, I stop.”',
      'Why trust an old note over today’s gut? The note was written before she had anything to defend. Now she has built the alpha, watched it daily and wants to be right.',
      'She looks for what changed. Volt now posts its orders a day before her data lands, so the edge her alpha fed on has gone.',
      'Even with no reason found, the note would still decide. It exists so she never has to judge in the heat of a loss.',
      'Closing her positions costs a few hundred dollars, tiny next to the loss, so the call is easy. Had leaving been costly, she’d have needed a plan for that too.',
    ],
    example:
      'A friend says he will keep a falling stock “until it gets back to what I paid”. He has no limit and no reason left except not wanting to admit the loss. A stop written in advance avoids that trap.',
    remember: 'Set your stop before you have anything to defend. Once it is hit and leaving is cheap, stop, even if you still like the idea.',
    activities: [
      {
        type: 'order',
        prompt: 'Put the story of Asha’s Volt alpha in order.',
        steps: [
          'On launch day, Asha writes her stop in a note',
          'The alpha earns for a few months',
          'It slides to $7,000 below its best',
          'She rereads the note and sees the stop is passed',
          'She closes the positions',
        ],
        explain: 'The stop comes first, before there is anything to defend. Only after the slide does the note matter, and she acts on it rather than on how she feels about the idea.',
      },
      {
        type: 'mcq',
        q: 'Asha’s alpha is $3,000 below its high. Her note says stop at $6,000, and nothing else looks wrong. What should she do?',
        options: [
          'Keep it: the stop has not been reached',
          'Cut it now, before it gets any worse than it already is',
          'Move the stop to $3,000 so she can cut it today',
        ],
        answer: 0,
        explain: 'The stop was set for a reason, and $3,000 is inside it. Cutting at every dip, or moving the stop to match today’s mood, would undo the point of deciding in advance.',
      },
    ],
  },
  {
    id: L4,
    title: 'Many rules, none trusted fully',
    notes: [
      'Kabir runs six alphas: one on orders, one on analyst views, one on price bounce-backs and three more. In any year two or three of them stall, but rarely the same ones.',
      'Added together, his yearly profit is far steadier than any single alpha’s. Each one catches a different piece of how prices move.',
      'Every month he looks at each alpha’s last quarter and nudges a little money from the ones slipping to the ones earning. He never puts everything on one.',
      'When the bounce-back alpha falls past its stop, he cuts it calmly. Five others keep earning, and two new ideas are tested and waiting.',
      'That is why he keeps researching in good years too. Spare ideas make cutting cheap; with no spares, letting go feels like losing everything.',
    ],
    example:
      'A cricket captain doesn’t give every over to his best bowler. He rotates five, leans on whoever is taking wickets today, and takes off the one being hit for sixes.',
    remember: 'Run many alphas at once, lean on the ones working now, and keep new ones ready to replace any you cut.',
    activities: [
      { type: 'sim', lab: 'diversity', task: 'Pick four alphas that reach at least 97% of the best combination' },
      {
        type: 'match',
        prompt: 'Match each of Kabir’s habits to why it helps.',
        pairs: [
          ['Running six alphas at once', 'One alpha stalling hurts less'],
          ['Nudging money toward the ones earning', 'The money follows what still fits the market'],
          ['Keeping tested spares ready', 'Cutting a broken alpha costs less'],
          ['Writing each stop before starting', 'Pride can’t move the line later'],
        ],
        explain: 'Each habit accepts that every alpha is imperfect. Many alphas spread the damage, recent results guide the money, spares make cutting painless, and a stop set in advance keeps pride out of the decision.',
      },
      {
        type: 'mcq',
        q: 'Last quarter four of Kabir’s alphas earned, one was flat and one fell past its stop. What does he do?',
        options: [
          'Cut every alpha that didn’t earn, the flat one too, just to be safe',
          'Keep all six exactly as they are, since six alphas protect him anyway',
          'Cut the one past its stop; nudge money to the four',
        ],
        answer: 2,
        explain: 'Only the alpha past its stop is cut. A flat quarter is a normal bad patch, so the flat one stays, with a little money moved toward the four that are earning.',
      },
    ],
  },
]

const bank = [
  {
    id: 'w1-ch3-q01',
    q: 'A classmate says: “My rule passed every backtest I ran, so it’s proven.” What is the problem?',
    options: [
      'Passing tests is evidence, but a later case can still break the rule',
      'Nothing: once a rule has passed every backtest you can run, it has become a law',
      'Backtests can never show anything useful about a rule',
      'Rules can only fail with real money, never on past data',
    ],
    answer: 0,
    explain: 'However many tests a rule passes, a new case can still go against it. Passing is a reason to run the alpha, not a reason to stop watching it.',
    lesson: L1,
  },
  {
    id: 'w1-ch3-q02',
    q: 'A rule about Kettle’s stock was right in 40 of the last 50 months. How should you see it?',
    options: [
      'Worthless, because it failed in 10 of the 50 months',
      'Proven, since it was right most months',
      'Useful but imperfect: it catches part of what moves the stock',
      'Certain to fail next month',
    ],
    answer: 2,
    explain: 'Being right most months says the rule picks up something real. The misses say it doesn’t see everything that moves Kettle.',
    lesson: L1,
  },
  {
    id: 'w1-ch3-q03',
    q: 'Your Orbit alpha has made money every year for six years. A teammate says you no longer need a plan for stopping it. Why is that wrong?',
    options: [
      'Six years is too short a time for any alpha to show real profits',
      'Any alpha can stop working, so you still need to know when you’d stop',
      'Stop plans are only for alphas that have already lost money for a while',
      'Orbit is a satellite firm, so the rule cannot apply to it',
    ],
    answer: 1,
    explain: 'A long good run is encouraging but says nothing certain about next year. The plan is cheapest to make while things are going well.',
    lesson: L1,
  },
  {
    id: 'w1-ch3-q04',
    q: 'Why can a trading rule work for years and then stop?',
    options: [
      'Rules only work in their first year',
      'Someone must have changed the alpha’s code without telling you',
      'It followed only part of what moves prices, and that part shifted',
      'It can’t: a rule that has worked for years never stops',
    ],
    answer: 2,
    explain: 'A formula is a small picture of a big, changing crowd. It can fit well for years and then stop fitting when the crowd’s habits move.',
    lesson: L1,
  },
  {
    id: 'w1-ch3-q05',
    q: 'An alpha’s profit line rose to $25,000, then fell to $19,000. What is the drawdown from that high?',
    options: ['$19,000', '$25,000', '$6,000', '$44,000'],
    answer: 2,
    explain: 'A drawdown is the fall from a high point to the low after it: $25,000 − $19,000 = $6,000.',
    lesson: L2,
  },
  {
    id: 'w1-ch3-q06',
    q: 'Alpha Orbit often dips $6,000 and recovers. Alpha Kite has never dipped more than $1,500. This week both are $4,000 below their highs. Which looks out of line with its own past?',
    options: ['Orbit', 'Kite', 'Both equally', 'Neither'],
    answer: 1,
    explain: 'Normal is set by each alpha’s own history. $4,000 is an ordinary dip for Orbit, but more than twice Kite’s worst ever.',
    lesson: L2,
  },
  {
    id: 'w1-ch3-q07',
    q: 'Which of these is a warning that an alpha may have stopped working?',
    options: [
      'Its profit line sets a new high for the first time in a year',
      'It has one small losing day in an otherwise normal month',
      'It trades the same stocks this week as it did last week',
      'Its Sharpe over recent months is far below its long-run Sharpe',
    ],
    answer: 3,
    explain: 'A Sharpe that sinks well below its usual level means the alpha is earning much less for the risk it takes. A single small losing day is normal, and a new high is good news.',
    lesson: L2,
  },
  {
    id: 'w1-ch3-q08',
    q: 'Early trend traders used a simple exit. Which matches it?',
    options: [
      'Sell on the very first day the price drops at all, however small the drop',
      'Sell once the price falls a set amount below its peak since you bought',
      'Never sell a stock that has risen, since a rising stock keeps on rising',
      'Sell after exactly one month, whatever the price has done since you bought',
    ],
    answer: 1,
    explain: 'They rode a rising stock and got out once it slipped a fixed distance from its top. That lets small wobbles pass but stops a real fall from eating all the gain.',
    lesson: L2,
  },
  {
    id: 'w1-ch3-q09',
    q: 'Today the trend traders’ exit is often applied to what?',
    options: [
      'The number of trades the alpha makes each day',
      'The running profit line of a whole alpha',
      'The size of each company the alpha holds',
      'Only one stock’s price, never anything else',
    ],
    answer: 1,
    explain: 'Instead of watching one stock’s price fall from its top, you watch the alpha’s profit line fall from its high, and stop the alpha when that drop goes too far.',
    lesson: L2,
  },
  {
    id: 'w1-ch3-q10',
    q: 'Your Kettle alpha used to earn most on the day after results. Lately it earns nothing then, and its small gains come on random days. Why look closer?',
    options: [
      'It is acting unlike its past, so what it relied on may have changed',
      'Gains on random days are always better',
      'It is still slightly up overall, so there is nothing to check',
      'Results days never matter to an alpha',
    ],
    answer: 0,
    explain: 'Behaving unlike its past is a warning even before a big loss shows up. The pattern it was built on may no longer be there.',
    lesson: L2,
  },
  {
    id: 'w1-ch3-q11',
    q: 'You are about to switch on a new alpha. When is the best time to decide the loss at which you will stop it?',
    options: [
      'Once it starts losing, so you can see how bad things really are',
      'Now, before you have anything to defend, while you are calm',
      'Never: a good alpha should always be given more time to recover',
      'After a year, once you have live results to look at and compare',
    ],
    answer: 1,
    explain: 'Once an alpha is losing, you are attached to it and hoping. A limit picked on day one, with nothing at stake yet, is the one you can trust later.',
    lesson: L3,
  },
  {
    id: 'w1-ch3-q12',
    q: 'Your Kite alpha has lost more than the stop you wrote down. Closing it costs very little. Your gut says it will come back. What should you do?',
    options: [
      'Wait for it to come back, since you still believe in the idea behind it',
      'Add more money so that the recovery pays more when it comes',
      'Move the stop further away so the alpha has more room',
      'Cut it: it is past the limit you set, and leaving is cheap',
    ],
    answer: 3,
    explain: 'The stop was written for exactly this moment, when your gut wants to hang on. Past the limit with a cheap way out means cut.',
    lesson: L3,
  },
  {
    id: 'w1-ch3-q13',
    q: 'Why is it often hardest to cut an alpha you designed yourself?',
    options: [
      'Your own alphas never lose money, so there is never a reason to',
      'Pride: dropping it feels like admitting you were wrong',
      'BRAIN won’t let you stop your own alpha',
      'It is always cheaper to keep an alpha running than to stop it',
    ],
    answer: 1,
    explain: 'Building an idea makes you confident in it, and that confidence makes it painful to let go even when the evidence turns. Writing the stop in advance takes that feeling out of the choice.',
    lesson: L3,
  },
  {
    id: 'w1-ch3-q14',
    q: 'Your alpha bet that a firm’s website visits lead its sales. You learn the visit counts now include bots, so that link is gone. The alpha is losing. What does this tell you?',
    options: [
      'The edge it fed on is gone, so there is nothing to wait for',
      'Nothing: losses always reverse if you hold on long enough',
      'It needs a longer window and more money to work again',
      'Bots make the visit counts more accurate, so the alpha should improve',
    ],
    answer: 0,
    explain: 'The whole bet was the link from visits to sales. With bots in the counts that link no longer exists, so any recovery would only be luck. Stop it.',
    lesson: L3,
  },
  {
    id: 'w1-ch3-q15',
    q: 'Two alphas are past their stops. Closing alpha A costs $200. Closing alpha B means selling a rarely traded stock, which would cost far more than B is likely to lose. Which is the clear case for cutting now?',
    options: [
      'B, because the harder an alpha is to sell, the sooner you must sell it',
      'Neither, because being past a stop is never a reason on its own',
      'A: past its limit, and the way out is cheap',
      'Both must be closed today at any cost',
    ],
    answer: 2,
    explain: 'Cutting makes sense when the loss is past your limit and leaving is not too costly. A meets both. For B, the exit itself is the problem, which is why a good plan also says how you would get out cheaply.',
    lesson: L3,
  },
  {
    id: 'w1-ch3-q16',
    q: 'Why hold several alphas instead of only your single best one?',
    options: [
      'Several alphas always earn more than one',
      'They stall at different times, so together they are steadier',
      'With more alphas, no single one of them can ever lose money',
      'BRAIN only pays for alphas that are submitted in groups',
    ],
    answer: 1,
    explain: 'Different rules fail at different times, so their bad patches partly cover each other and the total swings less.',
    lesson: L4,
  },
  {
    id: 'w1-ch3-q17',
    q: 'You hold five alphas. Two have earned well for six months and one has slid for the same six months. How would you shift money?',
    options: [
      'Move everything into the one that is sliding, since it is due a rebound',
      'Keep everything exactly as it is, whatever the recent results say',
      'Put all of the money into the better of the two that are earning',
      'Move a little toward the two earning and away from the one sliding',
    ],
    answer: 3,
    explain: 'Six months of results are real information about which alphas still fit the market, so let them nudge the money. Going all in on one throws away the protection of holding several.',
    lesson: L4,
  },
  {
    id: 'w1-ch3-q18',
    q: 'All your alphas are doing well. Why keep researching new ones?',
    options: [
      'So tested spares are ready to take over when one breaks',
      'Because alphas that are doing well are about to fail',
      'Because BRAIN deletes old alphas after a month',
      'No reason: stop researching once your alphas work',
    ],
    answer: 0,
    explain: 'Every alpha breaks eventually. With spares ready, cutting a broken one is easy; with none, people hang on to a failing rule because they have nothing to replace it with.',
    lesson: L4,
  },
  {
    id: 'w1-ch3-q19',
    q: 'A friend puts all his money on one rule he is sure of. What is the danger?',
    options: [
      'Being sure of a rule makes it work better, so there is no danger',
      'He should switch to a different single rule that has a longer record',
      'When that rule has a bad stretch, nothing else is earning',
      'One rule is always safer than many, because it is simpler',
    ],
    answer: 2,
    explain: 'Every rule has bad stretches. With one rule, its bad stretch is his whole result; with several, the others keep earning while it recovers or is cut.',
    lesson: L4,
  },
]

// The trend traders' exit on one stock: sell once the price falls a set distance below its top.
const trailingStop = {
  id: 'w1-ch3-c1',
  vars: {
    buy: { min: 50, max: 100, step: 10 },
    rise: { min: 10, max: 50, step: 10 },
    stop: { min: 10, max: 50, step: 10 },
  },
  shares: 100,
  sellAt: (v) => v.buy + v.rise - v.stop,
  facts: (v) => [
    { k: 'You bought 100 shares at', v: money(v.buy) },
    { k: 'Highest price since you bought', v: money(v.buy + v.rise) },
    { k: 'Your exit: sell once the price falls this far below its highest', v: money(v.stop) },
  ],
  setup: 'You bought a rising stock and set a trend trader’s exit. The price climbed to a high, then fell until your exit sold all 100 shares.',
  ask: 'Profit or loss on the trade?',
  profit: (v) => trailingStop.sellAt(v) > v.buy,
  working: (v) => {
    const high = v.buy + v.rise
    const sell = trailingStop.sellAt(v)
    const pnl = (sell - v.buy) * trailingStop.shares
    return (
      `Sold at ${money(high)} − ${money(v.stop)} = ${money(sell)}. ` +
      `(${money(sell)} − ${money(v.buy)}) × 100 shares = ${signedMoney(pnl)}: a ${pnl > 0 ? 'profit' : 'loss'}. ` +
      'It is a profit exactly when the price rose further than your exit distance.'
    )
  },
  // Gap between the rise and the exit distance, as a share of the exit distance; 0 at break-even.
  margin: (v) => Math.abs(v.rise - v.stop) / v.stop,
  h1: 'Use lesson 2, "Spotting a broken alpha": how the early trend traders’ exit works.',
  h2: 'The exit sells at the highest price minus the exit distance. Compare that selling price with what you paid.',
}

// The same exit on an alpha's profit line, plus the cost of closing its positions.
const cutTheAlpha = {
  id: 'w1-ch3-c2',
  vars: {
    peak: { min: 10000, max: 50000, step: 10000 },
    stop: { min: 5000, max: 40000, step: 5000 },
    exit: { min: 1000, max: 5000, step: 1000 },
  },
  net: (v) => v.peak - v.stop - v.exit,
  facts: (v) => [
    { k: 'Highest point of the alpha’s total profit since you started it', v: money(v.peak) },
    { k: 'Your stop: cut the alpha once it falls this far below that high', v: money(v.stop) },
    { k: 'One-off cost of closing all its positions', v: money(v.exit) },
  ],
  setup: 'You started an alpha at $0 profit. Its total profit rose to a high, then slid until it hit your stop, and you cut it and paid to close its positions.',
  ask: 'Overall profit or loss from running this alpha?',
  profit: (v) => cutTheAlpha.net(v) > 0,
  working: (v) => {
    const atStop = v.peak - v.stop
    const net = cutTheAlpha.net(v)
    return (
      `At the stop, total profit was ${money(v.peak)} − ${money(v.stop)} = ${signedMoney(atStop)}. ` +
      `Minus ${money(v.exit)} to close = ${signedMoney(net)}: a ${net > 0 ? 'profit' : 'loss'}.`
    )
  },
  // Net result as a share of the high; 0 at break-even.
  margin: (v) => Math.abs(cutTheAlpha.net(v)) / v.peak,
  h1: 'Use lesson 3, "Decide the exit on a calm day": a stop and the cost of leaving.',
  h2: 'Take the stop distance off the high to get the profit at the stop, then take off the closing cost. Above $0 is a profit.',
}

export default {
  id: 'w1-ch3',
  world: 1,
  chapter: 3,
  title: 'Cutting losses',
  book: { chapter: 3, page: 13 },
  lessons,
  bank,
  calls: [trailingStop, cutTheAlpha],
}

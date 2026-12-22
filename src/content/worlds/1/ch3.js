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
      'Your hostel canteen has served biryani every Friday for 30 weeks. Your rule: “Friday means biryani.”',
      'Thirty good Fridays feel like proof, but they aren’t. In week 31 it’s dal, and that one Friday shows the rule was never always true.',
      'No pile of good Fridays could have proved it. One bad Friday was enough to break it.',
      'Was the rule useless? No. It was right 30 times. It just missed what really sets the menu: the supplier, a holiday, a tight budget.',
      'Every alpha is a rule like this. “Stocks whose orders jump beat their peers” catches a real piece of how prices move, never all of it, and only for a while.',
      'So treat each alpha as a working guess. Expect it to fail some day, and decide now how you will notice and what you will do then.',
    ],
    example:
      'Your Stride alpha made money in 9 of the last 10 years. That is good evidence it catches something real. It is not proof that year 11 will pay, so you still decide in advance when you would stop trading it.',
    remember: 'No alpha is ever proven. Each one is partly right for a while, so plan for the day it stops working.',
    activities: [
      {
        type: 'mcq',
        q: 'A rule has worked 50 times in a row. Then, with clean data, it clearly fails once. What is the right reading?',
        options: [
          'The 50 successes prove it, so ignore the failure',
          'The failure shows it is not always true, though it can still be useful',
          'The rule was never useful at all',
        ],
        answer: 1,
        explain: 'Successes can never prove a rule for good, but one clear failure shows it has limits. A rule that was right 50 times still describes something real; it just isn’t perfect.',
      },
      {
        type: 'mcq',
        q: 'Why does “every rule breaks one day” mean you need a plan for cutting losses?',
        options: [
          'Because every alpha you run will stop working at some point, and you must notice and act when it does',
          'Because rules never work, so trading is pointless',
          'Because a loss plan makes a rule perfect',
        ],
        answer: 0,
        explain: 'If any alpha can fail, the question is not whether one of yours will break but when. A plan for spotting that and getting out keeps one broken rule from costing you too much.',
      },
    ],
  },
  {
    id: L2,
    title: 'Spotting a broken alpha',
    notes: [
      'Your Stride-orders alpha has run for four years. Its profit line climbs with dips along the way. The deepest dip so far: $5,000 below its high point.',
      'That fall from a high point to the low after it is a drawdown. The alpha’s own history tells you what size of drawdown is normal for it.',
      'This spring the line drops $12,000 below its high and keeps sliding. That is more than twice anything in its past.',
      'Two more warnings to watch: its Sharpe over recent months sinks far below its long-run level, or it starts acting unlike itself, such as losing on the days it used to win.',
      'The idea is old. Early trend traders bought a stock as it made new highs and sold once it slipped a fixed distance below its top. Today people apply that exit to an alpha’s profit line instead of one stock.',
    ],
    example:
      'Two alphas each lose $3,000 this month. Alpha A has often dropped $4,000 before and recovered. Alpha B never fell more than $1,000 in five years. Same loss, but only B is outside its normal range.',
    remember: 'Know what normal looks like. A drawdown deeper than ever, a sinking Sharpe or strange behaviour means the alpha may be broken.',
    activities: [
      { type: 'sim', lab: 'drawdown', task: 'Guess the drawdown within a quarter of its true size' },
      {
        type: 'mcq',
        q: 'An alpha’s profit line peaked at $40,000 and is now at $31,000. Its worst fall in the past was $3,000. What should you think?',
        options: [
          'Nothing: the line is still well above zero',
          'It is a $9,000 drawdown, three times its worst before, so it may be broken',
          'It is a $31,000 drawdown, so it has failed completely',
        ],
        answer: 1,
        explain: 'A drawdown is measured from the high point: $40,000 − $31,000 = $9,000. Being above zero doesn’t matter; what matters is that the fall is far outside what this alpha has done before.',
      },
    ],
  },
  {
    id: L3,
    title: 'Write the exit before you start',
    notes: [
      'Before Asha turns on her new Volt alpha, she writes three lines. Goal: beat other phone stocks. Normal trouble: dips of up to $4,000. Stop: cut it if it falls $6,000 below its high.',
      'Two months in, it is $7,000 below its high. Her gut says: “My idea is right. It will come back.”',
      'That voice is pride. Ideas you built yourself are the hardest to drop, which is why she wrote the stop on a calm day.',
      'She also asks why it used to work. It bet that order jumps lead the price. If Volt now announces orders before her data arrives, that reason is gone, and waiting is just gambling.',
      'Last, the cost of leaving. Closing her positions costs a few hundred dollars, small next to the loss limit she set. She cuts it.',
      'Loss past the limit you set, and a cheap way out: stop.',
    ],
    example:
      'A friend says he will keep a falling stock “until it gets back to what I paid”. He has no limit and no reason left except not wanting to admit the loss. A stop written in advance avoids that trap.',
    remember: 'Before you start, write the goal, the normal trouble and the stop. Past the stop, with a cheap way out, cut.',
    activities: [
      {
        type: 'order',
        prompt: 'Put Asha’s steps in order.',
        steps: [
          'Write the goal, the normal dips and the stop',
          'Turn the alpha on',
          'See the loss grow past the stop',
          'Check whether the reason it worked still holds',
          'Check that closing the positions is cheap',
          'Cut the alpha',
        ],
        explain: 'The plan comes first, while she is calm. Only once the loss passes the stop does she check the reason behind the alpha and the cost of getting out, and then she acts on her plan rather than her pride.',
      },
      {
        type: 'mcq',
        q: 'Asha’s alpha is $3,000 below its high. Her stop is at $6,000 and nothing else looks wrong. What does her plan say?',
        options: [
          'Cut it now, before it gets worse',
          'Keep it: this is within the normal trouble she expected',
          'Double the money in it',
        ],
        answer: 1,
        explain: 'She wrote down dips of up to $4,000 as normal. A $3,000 dip is inside that, so the plan says keep going. Cutting at every dip would throw away alphas that still work.',
      },
    ],
  },
  {
    id: L4,
    title: 'Many rules, none trusted fully',
    notes: [
      'Kabir runs six alphas: one on orders, one on analyst views, one on price bounce-backs and three more. In any year two or three of them stall, but rarely the same ones.',
      'Added together, his yearly profit is far steadier than any single alpha’s. Each one catches a different piece of how prices move.',
      'He trusts none of them fully. Each month he moves a little money toward the ones earning now and away from the ones slipping. Recent results are his best evidence of what still works.',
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
        prompt: 'Match each habit to why it helps.',
        pairs: [
          ['Running many alphas at once', 'One alpha stalling hurts less'],
          ['Leaning on the alphas earning now', 'Recent results show what still works'],
          ['Keeping tested spares ready', 'Cutting a broken alpha costs less'],
          ['Writing the stop before starting', 'Pride can’t move the line later'],
        ],
        explain: 'Each habit accepts that every alpha is imperfect. Many alphas spread the damage, recent results guide the money, spares make cutting painless, and a stop set in advance keeps pride out of the decision.',
      },
    ],
  },
]

const bank = [
  {
    id: 'w1-ch3-q01',
    q: 'A classmate says: “My rule passed every backtest I ran, so it’s proven.” What is the problem?',
    options: [
      'No number of passes proves a rule will always hold, though one clear failure can show it doesn’t',
      'Nothing: enough passes turn a rule into a law',
      'Backtests can never show anything at all',
      'Rules only fail with real money, never on past data',
    ],
    answer: 0,
    explain: 'Passing tests is evidence, not proof. However many times a rule works, a later case can still break it, so every alpha stays a working guess.',
    lesson: L1,
  },
  {
    id: 'w1-ch3-q02',
    q: 'A rule about Kettle’s stock was right in 40 of the last 50 months. How should you see it?',
    options: [
      'Worthless, because it failed 10 times',
      'Proven, because it was right most of the time',
      'Useful but imperfect: it catches part of what moves the stock',
      'Certain to fail next month',
    ],
    answer: 2,
    explain: 'A rule that is right most of the time describes something real, but its failures show it misses part of the picture. That is true of every alpha.',
    lesson: L1,
  },
  {
    id: 'w1-ch3-q03',
    q: 'Your Orbit alpha has made money every year for six years. A teammate says you no longer need a plan for stopping it. Why is that wrong?',
    options: [
      'Six years is too short to make any money',
      'Plans are only for alphas that have already lost',
      'Orbit is a satellite firm, so the rule cannot apply',
      'Any rule can stop working, however long it has worked, so you still need to know when you would stop',
    ],
    answer: 3,
    explain: 'A long run of good years is encouraging but proves nothing about the next one. Every alpha needs a plan for the day it breaks.',
    lesson: L1,
  },
  {
    id: 'w1-ch3-q04',
    q: 'Why can a trading rule work for years and then stop?',
    options: [
      'Rules only work in their first year',
      'It only ever caught part of what moves prices, and the market around it keeps changing',
      'Someone must have changed the rule’s code',
      'Rules that work for years never stop',
    ],
    answer: 1,
    explain: 'A rule is a simplified picture of a complicated, changing market. It can fit well for a while, and stop fitting when the part it missed starts to matter.',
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
      'Its profit line sets a new high',
      'It has a small loss on one day',
      'It trades the same stocks as last week',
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
      'Sell once the price falls a set amount below its highest point since you bought',
      'Sell on the first day the price drops at all',
      'Never sell a stock that has risen',
      'Sell after exactly one month, whatever happens',
    ],
    answer: 0,
    explain: 'They rode a rising stock and got out once it slipped a fixed distance from its top. That lets small wobbles pass but stops a real fall from eating all the gain.',
    lesson: L2,
  },
  {
    id: 'w1-ch3-q09',
    q: 'Today the trend traders’ exit is often applied to what?',
    options: [
      'The number of trades made each day',
      'The running profit line of a whole alpha',
      'The size of each company',
      'Only the price of one stock',
    ],
    answer: 1,
    explain: 'Instead of watching one stock’s price fall from its top, you watch the alpha’s profit line fall from its high, and stop the alpha when that drop goes too far.',
    lesson: L2,
  },
  {
    id: 'w1-ch3-q10',
    q: 'Your Kettle alpha used to earn most on the day after results. Lately it earns nothing then, and its small gains come on random days. Why look closer?',
    options: [
      'It is acting unlike its own history, which can mean the reason it worked has changed',
      'Gains on random days are always better',
      'It is still slightly up, so there is nothing to check',
      'Results days never matter to an alpha',
    ],
    answer: 0,
    explain: 'Behaving unlike its past is a warning even before a big loss shows up. The pattern it was built on may no longer be there.',
    lesson: L2,
  },
  {
    id: 'w1-ch3-q11',
    q: 'You are about to start a new alpha. Which plan fits this chapter?',
    options: [
      'Start trading and decide later when to stop',
      'Promise yourself never to stop it',
      'Write down the goal, the normal dips you expect and the loss at which you will stop',
      'Decide only how much profit you want',
    ],
    answer: 2,
    explain: 'Set the goal, the expected trouble and the stop while you are calm. Later, when the alpha is losing and you are attached to it, the plan makes the decision for you.',
    lesson: L3,
  },
  {
    id: 'w1-ch3-q12',
    q: 'Your Kite alpha has lost more than the stop you wrote down. Closing it costs very little. Your gut says it will come back. What should you do?',
    options: [
      'Wait for it to come back, since you believe in it',
      'Add more money so the recovery pays more',
      'Move the stop further away',
      'Cut it: the loss is past your limit and leaving is cheap',
    ],
    answer: 3,
    explain: 'A loss past the limit you set, with a cheap way out, is the case for cutting. The gut feeling is pride in the idea, which is exactly what the written stop guards against.',
    lesson: L3,
  },
  {
    id: 'w1-ch3-q13',
    q: 'Why is it often hardest to cut an alpha you designed yourself?',
    options: [
      'Your own alphas never lose money',
      'Pride: dropping it feels like admitting you were wrong',
      'BRAIN does not let you stop your own alphas',
      'It is always cheaper to keep an alpha than to stop it',
    ],
    answer: 1,
    explain: 'Building an idea makes you confident in it, and that confidence makes it painful to let go even when the evidence turns. Writing the stop in advance takes that feeling out of the choice.',
    lesson: L3,
  },
  {
    id: 'w1-ch3-q14',
    q: 'Your alpha bet that a firm’s website visits lead its sales. You learn the visit counts now include bots, so that link is gone. The alpha is losing. What does this tell you?',
    options: [
      'The reason behind it no longer holds, so hoping it recovers is a gamble',
      'Nothing: losses always reverse',
      'It needs a longer window and more money',
      'Bots make website data more accurate',
    ],
    answer: 0,
    explain: 'When an alpha breaks, check the belief it was built on. If that belief is now plainly false, there is no reason to expect a recovery, so stop it.',
    lesson: L3,
  },
  {
    id: 'w1-ch3-q15',
    q: 'Two alphas are past their stops. Closing alpha A costs $200. Closing alpha B means selling a rarely traded stock, which would cost far more than B is likely to lose. Which is the clear case for cutting now?',
    options: [
      'B, because it is harder to sell',
      'Neither, because both are past their stops',
      'A, because its loss is past the limit and the way out is cheap',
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
      'Several alphas always earn more than the best one',
      'Each is imperfect and they stall at different times, so together the results are steadier',
      'More alphas means no single one can ever lose',
      'BRAIN only pays for groups of alphas',
    ],
    answer: 1,
    explain: 'Every rule catches only part of reality and fails some of the time. Different rules fail at different times, so their bad patches partly cover each other and the total swings less.',
    lesson: L4,
  },
  {
    id: 'w1-ch3-q17',
    q: 'You hold five alphas. Two have earned well for six months and one has slid for the same six months. How would you shift money?',
    options: [
      'Move everything into the one that is sliding, since it is due a rebound',
      'Keep everything exactly as it is',
      'Put all the money into the best of the two',
      'Move a little toward the two earning now and away from the one sliding',
    ],
    answer: 3,
    explain: 'How an alpha is doing now is the best evidence of whether it still works, so the money leans that way. Going all in on one would bring back the problem of trusting a single rule.',
    lesson: L4,
  },
  {
    id: 'w1-ch3-q18',
    q: 'All your alphas are doing well. Why keep researching new ones?',
    options: [
      'So tested spares are ready when one breaks, which makes cutting it cheap',
      'Because doing well means they are about to fail',
      'Because BRAIN deletes old alphas every month',
      'There is no reason; stop researching once things work',
    ],
    answer: 0,
    explain: 'Every alpha breaks eventually. With spares ready, cutting a broken one is easy; with none, people hang on to a failing rule because they have nothing to replace it with.',
    lesson: L4,
  },
  {
    id: 'w1-ch3-q19',
    q: 'A friend puts all his money on one rule he believes in completely. What does this chapter warn him about?',
    options: [
      'Believing in a rule makes it work better',
      'He should switch to a different single rule',
      'Every rule fails sometimes, so trusting just one leaves him with nothing when it does',
      'One rule is always safer than many',
    ],
    answer: 2,
    explain: 'Believe in many rules a little and none completely. A single rule, however good, will fail at some point, and then everything fails with it.',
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
  banked: (v) => v.peak - v.stop - v.exit,
  facts: (v) => [
    { k: 'Highest point of the alpha’s total profit since you started it', v: money(v.peak) },
    { k: 'Your stop: cut the alpha once it falls this far below that high', v: money(v.stop) },
    { k: 'One-off cost of closing all its positions', v: money(v.exit) },
  ],
  setup: 'You started an alpha at $0 profit. Its total profit rose to a high, then slid until it hit your stop, and you cut it and paid to close its positions.',
  ask: 'Overall profit or loss from running this alpha?',
  profit: (v) => cutTheAlpha.banked(v) > 0,
  working: (v) => {
    const atStop = v.peak - v.stop
    const net = cutTheAlpha.banked(v)
    return (
      `At the stop, total profit was ${money(v.peak)} − ${money(v.stop)} = ${signedMoney(atStop)}. ` +
      `Minus ${money(v.exit)} to close = ${signedMoney(net)}: a ${net > 0 ? 'profit' : 'loss'}.`
    )
  },
  // Net result as a share of the high; 0 at break-even.
  margin: (v) => Math.abs(cutTheAlpha.banked(v)) / v.peak,
  h1: 'Use lesson 3, "Write the exit before you start": a stop and the cost of leaving.',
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

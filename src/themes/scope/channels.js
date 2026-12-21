// One colour per station, in station order: start, metrics, turnover, overfitting, drawdowns, diversity.
export const CHANNEL_COLORS = ['#a9aedb', '#ff4fd8', '#22d3ee', '#f5d90a', '#4ade80', '#ff9f1c']

// A station added later reuses the colours in turn.
export const channelColor = (index) => CHANNEL_COLORS[Math.max(index, 0) % CHANNEL_COLORS.length]

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
export const countWord = (n) => WORDS[n] ?? String(n)

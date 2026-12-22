import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { MAX_FREEZES, PRICES } from '@/game/money.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { fund, inventory } from '@/progress/store.js'
import { CARD, KICKER } from '@/play/playerParts.jsx'
import { formatMoney } from '@/play/format.js'
import { THEMES } from '@/themes/index.js'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import Page from './Page.jsx'

const PAID_LOOKS = ['scope', 'market', 'stickers']

function Item({ name, count, what, children }) {
  return (
    <li className={`${CARD} flex min-h-16 items-center gap-3`}>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{count == null ? name : `${name} (you have ${count})`}</span>
        <span className={`block ${KICKER}`}>{what}</span>
      </span>
      {children}
    </li>
  )
}

const BUTTON = 'min-h-11 min-w-20 flex-none'

// Streak freezes, test hints and looks. Prices are the same in every world.
export default function Shop() {
  const { Shell } = useTheme()
  const { state, store } = useStore()
  const [message, setMessage] = useState('')
  const cash = fund(state)
  const { freezes, hints } = inventory(state)

  function buy(item, name) {
    setMessage(store.buy(item) ? `Bought: ${name}.` : `Could not buy ${name}.`)
  }

  function buyButton(item, name, price, blocked = false) {
    return (
      <Button
        className={BUTTON}
        disabled={blocked || cash < price}
        aria-label={`Buy ${name} for ${formatMoney(price)}`}
        onClick={() => buy(item, name)}
      >
        {formatMoney(price)}
      </Button>
    )
  }

  return (
    <Page>
      <Shell title="Shop" back={{ to: '/', label: 'Home' }}>
        <div className="flex flex-col gap-4">
          <div className={`${CARD} flex items-baseline justify-between gap-3`}>
            <span className={KICKER}>Your fund</span>
            <span className="text-3xl font-extrabold">{formatMoney(cash)}</span>
          </div>
          <p className="text-base">
            You earn from lessons, puzzles, tests and trade calls. Wrong trade calls, test retakes and days away cost money.
          </p>
          <ul aria-label="For sale" className="flex flex-col gap-2">
            <Item
              name="Streak freeze"
              count={freezes}
              what={`Miss one day and your streak survives. Hold at most ${MAX_FREEZES}.`}
            >
              {buyButton('freeze', 'Streak freeze', PRICES.freeze, freezes >= MAX_FREEZES)}
            </Item>
            <Item name="Test hint" count={hints} what="Crosses out two wrong answers on one question. One per test.">
              {buyButton('hint', 'Test hint', PRICES.hint)}
            </Item>
            {PAID_LOOKS.map((id) => {
              const name = `Look: ${THEMES.find((t) => t.id === id).name}`
              const what = 'Restyle the whole app. Your progress stays the same.'
              if (!state.looks[id]) return <Item key={id} name={name} what={what}>{buyButton(`look:${id}`, name, PRICES.look)}</Item>
              const inUse = state.theme === id
              return (
                <Item key={id} name={name} what={what}>
                  <Button
                    variant="outline"
                    className={BUTTON}
                    disabled={inUse}
                    aria-label={inUse ? `${name} in use` : `Use ${name}`}
                    onClick={() => store.setTheme(id)}
                  >
                    {inUse ? 'In use' : 'Use'}
                  </Button>
                </Item>
              )
            })}
          </ul>
          <p aria-live="polite" className="text-base">{message}</p>
        </div>
      </Shell>
    </Page>
  )
}

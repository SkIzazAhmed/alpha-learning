import { WORLDS } from '@/content/worlds/index.js'
import { useStore } from '@/progress/StoreProvider.jsx'
import { chapterSpan } from '@/play/levelView.js'
import Stickers from './Stickers.jsx'
import Shell from './Shell.jsx'

// One world's album page, with each slot's full note. A world still to come is blank.
export default function WorldView({ world }) {
  const { state } = useStore()
  return (
    <Shell title={world.name} back={{ to: '/', label: 'Worlds' }}>
      <p>{`World ${world.id} of ${WORLDS.length}, ${chapterSpan(world)}`}</p>
      {world.available ? (
        <Stickers state={state} world={world} detailed />
      ) : (
        <div className="sk-page is-blank">
          <p>Coming soon</p>
        </div>
      )}
    </Shell>
  )
}

import { Navigate, useParams } from 'react-router-dom'
import { LEVELS } from '@/content/worlds/index.js'
import LessonPlayer from '@/play/LessonPlayer.jsx'
import { useTheme } from '@/themes/ThemeProvider.jsx'
import Page from './Page.jsx'

export default function Lesson() {
  const { id } = useParams()
  const { Shell } = useTheme()
  const level = LEVELS.find((l) => l.lessons.some((lesson) => lesson.id === id))
  if (!level) return <Navigate to="/" replace />
  const i = level.lessons.findIndex((lesson) => lesson.id === id)
  const next = level.lessons[i + 1]
  return (
    <Page>
      <Shell>
        <LessonPlayer lesson={level.lessons[i]} closeTo={`/level/${level.id}`} nextTo={next && `/lesson/${next.id}`} />
      </Shell>
    </Page>
  )
}

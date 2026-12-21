// worlds: [{ id, levels: [{ id }] }]. progressView: { worlds, testsPassed, bossesCleared, lessonsDone } (Sets).

export function levelOrder(worlds) {
  return worlds.flatMap((world) => world.levels.map((level) => level.id))
}

// Money counts only on the first level of World 1, or after the previous level's test
// (or the previous world's boss, for a world's first level).
export function canEarn(progressView, levelId) {
  const { worlds, testsPassed, bossesCleared } = progressView
  const worldIndex = worlds.findIndex((world) => world.levels.some((level) => level.id === levelId))
  if (worldIndex < 0) return false
  const levels = worlds[worldIndex].levels
  const i = levels.findIndex((level) => level.id === levelId)
  if (i > 0) return testsPassed.has(levels[i - 1].id)
  return worldIndex === 0 || bossesCleared.has(worlds[worldIndex - 1].id)
}

export function bossOpen(progressView, worldId) {
  const world = progressView.worlds.find((w) => w.id === worldId)
  return Boolean(world) && world.levels.every((level) => progressView.testsPassed.has(level.id))
}

// lessonIds of a level come from the worlds data: level.lessons = [{ id }].
export function levelPartsOpen(progressView, levelId) {
  const level = progressView.worlds.flatMap((w) => w.levels).find((l) => l.id === levelId)
  if (!level) return { calls: false, test: false }
  const open = level.lessons.every((lesson) => progressView.lessonsDone.has(lesson.id)) && canEarn(progressView, levelId)
  return { calls: open, test: open }
}

import { test, expect } from '@playwright/test'
import ch1 from '../src/content/worlds/1/ch1.js'

// Runs against the build made with VITE_FAKE_AUTH=1, whose stand-in backend keeps its
// accounts and saved progress in this browser's storage.
const exactly = (name) => ({ name, exact: true })

async function solveActivity(page, activity) {
  if (activity.type === 'mcq') {
    await page.getByRole('button', exactly(activity.options[activity.answer])).click()
  } else if (activity.type === 'order') {
    for (const step of activity.steps) await page.getByRole('button', exactly(step)).click()
  } else if (activity.type === 'match') {
    const terms = page.getByRole('group', { name: 'Terms' })
    const meanings = page.getByRole('group', { name: 'Meanings' })
    for (const [term, meaning] of activity.pairs) {
      await terms.getByRole('button', exactly(term)).click()
      await meanings.getByRole('button', exactly(meaning)).click()
    }
  } else if (activity.type === 'sim' && activity.lab === 'build-alpha') {
    for (const part of ['Data field', 'Time-series step', 'Cross-sectional step', 'Neutralize by']) {
      await page.getByRole('radiogroup', { name: part }).getByRole('radio').first().click()
    }
    await expect(page.getByText('Task done.')).toBeVisible()
  } else {
    throw new Error(`No way to solve a ${activity.type} activity`)
  }
}

const fundLink = (page) => page.getByRole('link', { name: /^Fund \$/ })
const signInButton = (page) => page.getByRole('button', exactly('Continue with Google'))

test('phone: sign in, play a lesson, sign out and back in, and the fund is kept', async ({ page }) => {
  const problems = []
  page.on('pageerror', (e) => problems.push(e.message))

  await page.goto('/')
  await expect(page.getByText('Admins of this game can see your name, email and progress.')).toBeVisible()
  await signInButton(page).click()
  await expect(fundLink(page)).toHaveAccessibleName(/^Fund \$10,000\b/)

  const lesson = ch1.lessons[0]
  await page.getByRole('link', exactly(`Continue: ${lesson.title}`)).click()
  await expect(page.getByRole('heading', exactly(lesson.title))).toBeVisible()
  await page.getByRole('button', exactly('Got it, quiz me')).click()
  for (const [step, activity] of lesson.activities.entries()) {
    await solveActivity(page, activity)
    const last = step === lesson.activities.length - 1
    await page.getByRole('button', exactly(last ? 'Finish lesson' : 'Continue')).click()
  }
  await expect(page.getByRole('heading', exactly('Lesson done'))).toBeVisible()
  await page.getByRole('link', exactly('Back to the map')).click()
  await page.goto('/')

  // The lesson's pay, and its puzzle bonus if it has one.
  await expect(fundLink(page)).toHaveAccessibleName(/^Fund \$1[12],\d{3}\b/)
  const fund = (await fundLink(page).ariaSnapshot()).match(/\$[\d,]+/)[0]

  await page.getByRole('link', exactly('Settings')).click()
  await expect(page.getByText('Demo Player', { exact: true })).toBeVisible()
  await expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 15000 })
  await page.getByRole('button', exactly('Sign out')).click()
  await expect(signInButton(page)).toBeVisible()
  // Signing out leaves nothing of the account's progress on this device.
  expect(await page.evaluate(() => localStorage.getItem('alphaLearn.v1:demo-user'))).toBeNull()

  await signInButton(page).click()
  await expect(signInButton(page)).toBeHidden()
  await page.goto('/')
  await expect(fundLink(page)).toHaveAccessibleName(new RegExp(`^Fund \\${fund}\\b`))
  expect(problems).toEqual([])
})

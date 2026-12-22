import { test, expect } from '@playwright/test'
import ch1 from '../src/content/worlds/1/ch1.js'
import { makeCall } from '../src/game/calls.js'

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
    // The challenge is won once every one of the four parts has a choice.
    for (const part of ['Data field', 'Time-series step', 'Cross-sectional step', 'Neutralize by']) {
      await page.getByRole('radiogroup', { name: part }).getByRole('radio').first().click()
    }
    await expect(page.getByText('Task done.')).toBeVisible()
  } else {
    throw new Error(`No way to solve a ${activity.type} activity`)
  }
}

const fundLink = (page, amount) => page.getByRole('link', { name: new RegExp(`^Fund \\${amount}\\b`) })

test('phone: play Chapter 1 through its test, and keep it all after a reload', async ({ page }) => {
  const problems = []
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()))
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))

  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-look', 'notebook')
  await expect(page.getByRole('heading', exactly('AlphaLearn'))).toBeVisible()
  await expect(fundLink(page, '$10,000')).toBeVisible()
  // The page names its own icon, so the browser never asks for a missing /favicon.ico.
  const icon = await page.locator('link[rel="icon"]').getAttribute('href')
  expect((await page.request.get(icon)).headers()['content-type']).toContain('image/png')

  await page.getByRole('link', exactly(`Continue: ${ch1.lessons[0].title}`)).click()
  for (const [i, lesson] of ch1.lessons.entries()) {
    await expect(page.getByRole('heading', exactly(lesson.title))).toBeVisible()
    await page.getByRole('button', exactly('Got it, quiz me')).click()
    for (const [step, activity] of lesson.activities.entries()) {
      await solveActivity(page, activity)
      const last = step === lesson.activities.length - 1
      await page.getByRole('button', exactly(last ? 'Finish lesson' : 'Continue')).click()
    }
    await expect(page.getByRole('heading', exactly('Lesson done'))).toBeVisible()
    const last = i === ch1.lessons.length - 1
    await page.getByRole('link', exactly(last ? 'Back to the map' : 'Next lesson')).click()
  }
  // 4 lessons at $1,000 and 3 puzzle bonuses at $1,500.
  await expect(fundLink(page, '$18,500')).toBeVisible()

  // Trade call 1: rebuild its numbers from the saved seed to make the right call.
  await page.getByRole('link', { name: /^Trade call 1 of 2/ }).click()
  await expect(page.getByRole('button', exactly('Profit'))).toBeVisible()
  const seed = await page.evaluate(() => JSON.parse(localStorage.getItem('alphaLearn.v1')).calls['w1-ch1:1'].seed)
  const { profit } = makeCall(ch1.calls[0], seed)
  await page.getByRole('button', exactly(profit ? 'Profit' : 'Loss')).click()
  await expect(page.getByText('Good call', { exact: true })).toBeVisible()
  // A right call pays less once a hint has opened, so this assumes it was answered within 30 s.
  await expect(fundLink(page, '$22,500')).toBeVisible()
  await page.getByRole('link', exactly('Back to the level')).click()

  await page.getByRole('link', { name: /^Take the level test/ }).click()
  for (let k = 1; k <= 5; k++) {
    await expect(page.getByText(`Question ${k} of 5`)).toBeVisible()
    const text = await page.getByRole('heading', { level: 1 }).innerText()
    const question = ch1.bank.find((q) => q.q === text)
    expect(question, `question in the bank: ${text}`).toBeTruthy()
    await page.getByRole('button', exactly(question.options[question.answer])).click()
    await page.getByRole('button', exactly(k === 5 ? 'See my score' : 'Next question')).click()
  }
  await expect(page.getByRole('heading', exactly('5 of 5'))).toBeVisible()
  await expect(fundLink(page, '$28,500')).toBeVisible()
  await page.getByRole('link', exactly('Collect and continue')).click()

  await page.reload()
  await expect(fundLink(page, '$28,500')).toBeVisible()
  await expect(page.getByText('Done', { exact: true })).toHaveCount(ch1.lessons.length)
  await expect(page.getByRole('link', { name: /^Trade call 1 of 2.*Good call/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Take the test again.*best 5 of 5/ })).toBeVisible()

  // No sideways scroll on a phone, and nothing went wrong on the way.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  expect(problems).toEqual([])
})

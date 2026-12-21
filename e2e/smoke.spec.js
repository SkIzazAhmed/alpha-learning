import { test, expect } from '@playwright/test'

const FIFTY = /(^|\D)50(\D|$)/

async function nudge(page, name, key, times) {
  const thumb = page.getByRole('slider', { name })
  await thumb.focus()
  for (let i = 0; i < times; i++) await page.keyboard.press(key)
}

test('phone: pick a look, finish Metrics, keep XP across reload and look change', async ({ page }) => {
  await page.goto('/pick-a-look')
  await page.getByRole('radio', { name: /Sticker album/ }).click()
  await page.getByRole('button', { name: 'Use Sticker album' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-look', 'stickers')
  await expect(page.getByTestId('xp-total')).toBeVisible()

  await page.goto('/station/metrics')
  await expect(page.getByRole('heading', { name: 'Metrics' }).first()).toBeVisible()

  // The challenge preset starts at turnover 40; bring it down to 12.
  await nudge(page, /turnover/i, 'ArrowLeft', 28)
  await expect(page.getByRole('slider', { name: /turnover/i })).toHaveAttribute('aria-valuetext', '12%')
  await expect(page.getByText('Challenge done').first()).toBeVisible()

  // Quiz: right answers are 1, 2, 1.
  for (const answer of ['B', 'Nothing', 'Profit per unit of day-to-day ups and downs']) {
    await page.getByRole('button', { name: answer, exact: true }).click()
  }

  await page.reload()
  await page.goto('/')
  await expect(page.getByTestId('xp-total')).toContainText(FIFTY)
  await expect(page.getByRole('link', { name: /Metrics.*Stuck in/ })).toBeVisible()

  await page.goto('/settings')
  await page.getByRole('link', { name: /Change look/i }).click()
  await page.getByRole('radio', { name: /Signal scope/ }).click()
  await page.getByRole('button', { name: 'Use Signal scope' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-look', 'scope')
  await expect(page.getByTestId('xp-total')).toContainText(FIFTY)
})

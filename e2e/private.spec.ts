import { test, expect, type Page } from '@playwright/test'

const marker = 'Synthetic Cedar'
async function addAccount(page: Page) {
  await page.getByLabel('Account nickname').fill(marker)
  await page.getByRole('button', {name:'Add account'}).click()
  await expect(page.getByRole('listitem')).toContainText(marker)
}

test('private accounts stay in this tab and disappear on navigation and refresh', async ({page, context}) => {
  await page.setViewportSize({width:360,height:800})
  await page.goto('/')
  await page.getByText('Private Session').click()
  await addAccount(page)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(360)
  const other = await context.newPage()
  await other.goto('/#/private')
  await expect(other.getByText('No accounts in this session.')).toBeVisible()
  expect(await page.evaluate(async () => [
    localStorage.length, sessionStorage.length, (await indexedDB.databases()).length,
  ])).toEqual([0,0,0])
  await page.reload()
  await expect(page.getByText('No accounts in this session.')).toBeVisible()
  await addAccount(page)
  await page.getByText('ArthaTrace').click()
  await page.getByText('Explore Demo').click()
  await expect(page.getByText(/Synthetic demo/)).toBeVisible()
  await page.goBack()
  await page.goBack()
  await expect(page.getByText('No accounts in this session.')).toBeVisible()
})

test('duplicate, cancel, clear and manual lock', async ({page}) => {
  await page.goto('/#/private')
  await addAccount(page)
  await addAccount(page)
  await expect(page.getByRole('alert')).toContainText('already')
  page.once('dialog', dialog => dialog.dismiss())
  await page.getByText('Clear session').click()
  await expect(page.getByRole('listitem')).toBeVisible()
  page.once('dialog', dialog => dialog.accept())
  await page.getByText('Clear session').click()
  await expect(page.getByText('No accounts in this session.')).toBeVisible()
  await addAccount(page)
  await page.getByText('Lock and end session').click()
  await expect(page.getByRole('status')).toHaveText('Session ended')
  await expect(page.getByText(marker)).toHaveCount(0)
})

test('activity extends the ten-minute timeout', async ({page}) => {
  await page.clock.install()
  await page.goto('/#/private')
  await addAccount(page)
  await page.clock.fastForward('09:00')
  await page.getByLabel('Account nickname').press('A')
  await page.clock.fastForward('02:00')
  await expect(page.getByRole('listitem')).toBeVisible()
  await page.clock.fastForward('08:01')
  await expect(page.getByRole('status')).toHaveText('Session ended')
})

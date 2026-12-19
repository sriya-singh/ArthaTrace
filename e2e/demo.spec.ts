import { test, expect } from '@playwright/test'

for (const width of [390, 1280]) {
  test('demo at width ' + width, async ({ page }) => {
    await page.setViewportSize({width,height:844})
    await page.goto('/')
    await expect(page.getByRole('link',{name:'Encrypted vault'})).toBeVisible()
    await page.getByText('Explore Demo').click()
    await expect(page.getByText(/Synthetic demo/)).toBeVisible()
    const layout = page.getByLabel('Statement layout')
    await layout.selectOption('signed')
    const download = page.waitForEvent('download')
    await page.getByText('Download PDF').click()
    expect((await download).suggestedFilename()).toBe('signed.pdf')
    await page.getByText('Reset demo').click()
    await expect(layout).toHaveValue('split')
    expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width)
  })
}

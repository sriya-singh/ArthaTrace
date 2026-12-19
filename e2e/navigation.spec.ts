import {test,expect} from '@playwright/test'

for (const width of [360,1280]) test('Workspace navigation preserves the ledger filter at '+width,async({page})=>{
  await page.setViewportSize({width,height:820})
  await page.goto('/#/demo')
  await expect(page.locator('body')).toHaveCSS('color-scheme','dark')
  await page.getByText('Preview sample PDF').click()
  await page.getByRole('button',{name:/Review import/}).click()
  await page.getByText('Approve and commit').click()
  const nav=page.getByRole('navigation',{name:'Workspace navigation'})
  const transactions=nav.getByRole('button',{name:'Transactions'})
  await transactions.click()
  const search=page.getByPlaceholder('Fuzzy search')
  await search.fill('stream')
  for(const name of ['Cash flow','Recurring payments','What-if simulator','Merchant Manager','Review inbox']){
    const button=nav.getByRole('button',{name})
    await button.click()
    await expect(button).toHaveAttribute('aria-current','page')
    const screen=page.getByRole('dialog')
    await expect(screen).toBeVisible()
    if(name==='Cash flow') {
      await expect(screen.locator('.recharts-bar-rectangle:visible').first()).toBeVisible()
      await page.screenshot({path:test.info().outputPath('cash.png'),animations:'disabled'})
    }
    expect(await screen.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true)
  }
  await transactions.click()
  await expect(search).toHaveValue('stream')
  await expect(page.getByRole('region',{name:'Transaction explorer'})).toBeVisible()
})

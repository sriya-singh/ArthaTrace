import { expect, test } from '@playwright/test'
import { PDFDocument, degrees, StandardFonts } from 'pdf-lib'

async function fixture(second: 'scan' | 'valid' | 'header' | 'broken' | 'continuation') {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Courier)
  for (const i of [0,1]) {
    const p = doc.addPage([600,500])
    if (i) p.setRotation(degrees(90))
    function put(text: string, x: number, y: number) {
      p.drawText(text, { x: x + i * 20, y, font, size:10 })
    }
    if (i && second === 'scan') {
      const image = await doc.embedPng('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')
      p.drawImage(image, {width:600,height:500})
      continue
    }
    put('Date',25,440)
    put('Narration',150,440)
    put('Amount',330,440)
    put('Balance',450,440)
    if (i && second === 'header') continue
    if (i && second === 'continuation') put('Unclear',150,429)
    put(i ? '01/10/2026' : '02/10/2026',25,400)
    put('Sample',150,400)
    put('Market',150,387)
    put('-12',330,400)
    put(i && second === 'broken' ? '???' : '.50',354,400)
    put(i ? '87.50' : '100.00',450,400)
    put('Page ' + (i+1) + ' of 2',220,20)
  }
  return { name:'synthetic.pdf', mimeType:'application/pdf', buffer:Buffer.from(await doc.save()) }
}

test('sample layouts use the real parser and reset drops rows', async ({page}) => {
  await page.goto('/#/demo')
  for (const layout of ['split','signed']) {
    await page.getByLabel('Statement layout').selectOption(layout)
    await page.getByText('Preview sample PDF').click()
    await expect(page.getByText('54 rows across 6 pages')).toBeVisible()
    await expect(page.getByRole('table')).toContainText('Salary')
    await expect(page.getByRole('table')).toContainText(layout === 'split' ? 'Debit' : 'Amount', {ignoreCase:true})
    await page.getByRole('button',{name:'Next'}).click()
    await expect(page.getByText(/Showing 11/)).toBeVisible()
    await page.getByText('Reset demo').click()
    await expect(page.getByRole('table')).toHaveCount(0)
  }
})

test('offline private preview preserves reverse order, rotation, shifted columns, wraps and fragments', async ({page,context}) => {
  await page.setViewportSize({width:360,height:820})
  await page.goto('/#/private')
  const input = page.getByLabel('Choose PDF')
  await expect(input).toBeEnabled()
  const requests: string[] = []
  context.on('request', request => requests.push(request.method()))
  page.on('websocket', () => requests.push('socket'))
  await context.setOffline(true)
  await input.setInputFiles(await fixture('valid'))
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('02/10/2026')
  await expect(rows.last()).toContainText('01/10/2026')
  await expect(rows.last()).toContainText('Sample Market')
  await expect(rows.last()).toContainText('-12.50')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(360)
  expect(requests).toEqual([])
  await page.getByText('Lock and end session').click()
  await expect(page.getByRole('table')).toHaveCount(0)
})

test('reject unreadable pages and explicitly flag recoverable rows', async ({page}) => {
  await page.goto('/#/private')
  const input = page.getByLabel('Choose PDF')
  await expect(input).toBeEnabled()
  for (const variant of ['scan','header'] as const) {
    await input.setInputFiles(await fixture(variant))
    await expect(page.getByRole('alert')).toContainText('Page 2')
    await expect(page.getByRole('table')).toHaveCount(0)
  }
  for (const variant of ['broken','continuation'] as const) {
    await input.setInputFiles(await fixture(variant))
    await expect(page.getByText(/Incomplete statement/)).toBeVisible()
    await page.getByText(/Excluded lines/).click()
    await expect(page.getByText(/Page 2 · line/).first()).toBeVisible()
    await expect(page.getByRole('table')).toContainText('02/10/2026')
  }
  await input.setInputFiles({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('bad')})
  await expect(page.getByRole('alert')).toContainText('signature')
  await input.setInputFiles({name:'bad.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7')})
  await expect(page.getByRole('alert')).toContainText('Cannot read')
})

test('cancel during sample load allows retry', async ({page}) => {
  await page.goto('/#/demo')
  await page.route('**/demo/split.pdf', async route => {
    await page.getByText('Cancel extraction').click()
    await route.abort()
  }, {times:1})
  await page.getByText('Preview sample PDF').click()
  await expect(page.getByText('Preview sample PDF')).toBeVisible()
  await page.getByText('Preview sample PDF').click()
  await expect(page.getByRole('table')).toBeVisible()
})

test('filters span the entire preview and reset pagination without changing source rows', async ({page}) => {
  await page.goto('/#/demo')
  await page.getByText('Preview sample PDF').click()
  await page.getByRole('button',{name:'Next'}).click()
  await page.getByLabel('Search particulars').fill('stream plus')
  await expect(page.locator('tbody tr')).toHaveCount(6)
  await page.getByLabel('Minimum ₹').fill('200')
  await expect(page.locator('tbody tr')).toHaveCount(2)
  await page.getByLabel('To date').fill('2026-11-30')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByLabel('Direction',{exact:true}).selectOption('credit')
  await expect(page.getByText('No matching transactions.')).toBeVisible()
  await page.getByText('Clear filters').click()
  await expect(page.getByText(/Showing 1–10 of 54/)).toBeVisible()
})

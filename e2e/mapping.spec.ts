import { test, expect } from '@playwright/test'
import { PDFDocument, StandardFonts } from 'pdf-lib'

async function file(date: string, swapped = false) {
  const pdf = await PDFDocument.create()
  const p = pdf.addPage([640,480])
  const font = await pdf.embedFont(StandardFonts.Courier)
  const draw = (cells: string[], y: number) => {
    if (swapped) [cells[1],cells[2]] = [cells[2],cells[1]]
    cells.forEach((text,i) => p.drawText(text,{font,size:10,x:[20,145,285,400,490][i],y}))
  }
  draw(['Booked','Details','Code','Amount','Dr/Cr'],420)
  draw([date,'Metro','TEST','125.50','DR'],390)
  return { name:'fictional.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save()) }
}

test('map an unfamiliar header, version and reuse in memory, review conflicts and delete', async ({page}) => {
  await page.goto('/#/private')
  const input = page.getByLabel('Choose PDF')
  await expect(input).toBeEnabled()
  await input.setInputFiles(await file('25/10/2026'))
  await expect(page.getByText('Column mapping')).toBeVisible()
  await page.getByLabel('Field 1').selectOption('date')
  await page.getByLabel('Field 2').selectOption('description')
  await page.getByLabel('Date format').selectOption('dd/MM/yyyy')
  await expect(page.getByRole('table')).toContainText('-125.50')
  await page.getByLabel('Format name').fill('Transit')
  await page.getByText('Save this format').click()
  await expect(page.getByText('Using Transit · v1')).toBeVisible()
  await page.getByText('Edit mapping').click()
  await page.getByLabel('Field 3').selectOption('reference')
  page.once('dialog',d => d.accept())
  await page.getByText('Update format').click()
  await page.getByText('Discard preview').click()
  await input.setInputFiles(await file('25/11/2026'))
  await expect(page.getByText('Using Transit · v2')).toBeVisible()
  await expect(page.getByRole('table')).toContainText('2026-11-25')
  await input.setInputFiles(await file('11/25/2026'))
  await expect(page.getByRole('heading',{name:/Check date format/})).toBeVisible()
  await expect(page.getByText('Update format')).toBeEnabled()
  await input.setInputFiles(await file('25/12/2026',true))
  await expect(page.getByLabel('Saved format')).toHaveValue('')
  await expect(page.getByText('Column mapping')).toBeVisible()
  await page.getByLabel('Saved format').selectOption({label:'Transit · v2'})
  page.once('dialog',d => d.accept())
  await page.getByText('Delete format').click()
  await expect(page.getByLabel('Saved format').locator('option')).toHaveCount(1)
})

test('seven-column mapping saves independently of corrections and retains source evidence', async ({page}) => {
  const pdf = await PDFDocument.create()
  const sheet = pdf.addPage([800,500])
  const font = await pdf.embedFont(StandardFonts.Courier)
  function draw(values:string[],y:number) {
    values.forEach((text,i) => {
      if (text) sheet.drawText(text,{font,size:10,x:[20,125,220,430,510,600,715][i],y})
    })
  }
  draw(['Tran Date','Chq No','Particulars','Debit','Credit','Balance','Init. Br'],440)
  draw(['01-11-2026','','Salary','--','500','500 Cr','A'],400)
  draw(['02-11-2026','','Market','bad','--','450 Cr','A'],360)
  draw(['03-11-2026','','Metro','20','--','430 Cr','A'],320)
  const sample = {name:'synthetic.pdf',mimeType:'application/pdf',buffer:Buffer.from(await pdf.save())}
  await page.goto('/#/private')
  const input = page.getByLabel('Choose PDF')
  await expect(input).toBeEnabled()
  await input.setInputFiles(sample)
  await page.getByLabel('Date format').selectOption('dd-MM-yyyy')
  await page.getByLabel('Format name').fill('Seven columns')
  await expect(page.getByText(/2 preview rows · 1 require review/)).toBeVisible()
  await page.getByText('Save this format').click()
  await expect(page.getByLabel('Saved format')).not.toHaveValue('')
  const review = page.getByRole('region',{name:'Review transactions'})
  await expect(review.getByRole('heading')).toContainText('Page 1 · line 3 — Invalid debit')
  await review.getByRole('textbox',{name:'Debit',exact:true}).fill('50')
  await review.getByText('Apply correction').click()
  await expect(page.getByText(/3 preview rows · 0 require review/)).toBeVisible()
  await expect(page.getByRole('table')).toContainText('-50.00')
  await page.getByText('Undo correction').click()
  await expect(review.getByRole('textbox',{name:'Debit',exact:true})).toHaveValue('bad')
  page.once('dialog',dialog => dialog.accept())
  await review.getByText('Mark as metadata').click()
  await expect(page.getByText(/1 metadata lines/)).toBeVisible()
  await input.setInputFiles(sample)
  await expect(review.getByRole('textbox',{name:'Debit',exact:true})).toHaveValue('bad')
  await expect(page.getByLabel('Saved format')).not.toHaveValue('')
})

test('wrapped Init. Br header followed by a page without a repeated header', async ({page}) => {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Courier)
  for (const i of [0,1]) {
    const sheet = doc.addPage([800,500])
    const put = (text:string,x:number,y:number) => sheet.drawText(text,{font,size:10,x,y})
    if (!i) {
      const labels = ['Tran Date','Chq No','Particulars','Debit','Credit','Balance','Init.']
      labels.forEach((label,j) => put(label,[20,125,220,430,510,600,715][j],440))
      put('Br',715,426)
    }
    if (i) {
      put('Page 2 of 2',20,470)
      put('Continuation fragment',220,440)
      put('03-11-2026',20,420)
      put('Incomplete amount',220,420)
    }
    put(i ? '02-11-2026' : '01-11-2026',20,380)
    put(i ? 'Second payment' : 'First payment',220,380)
    put('10',430,380)
    put(i ? '80' : '90',600,380)
    put('A',715,380)
  }
  await page.goto('/#/private')
  const input = page.getByLabel('Choose PDF')
  await expect(input).toBeEnabled()
  await input.setInputFiles({name:'branch.pdf',mimeType:'application/pdf',buffer:Buffer.from(await doc.save())})
  await expect(page.getByLabel('Header height')).toHaveValue('1')
  await page.getByLabel('Date format').selectOption('dd-MM-yyyy')
  await expect(page.getByRole('table')).toContainText('Second payment')
  await expect(page.getByText(/2 preview rows · 2 require review/)).toBeVisible()
  await expect(page.getByRole('heading',{name:/Ambiguous continuation/})).toBeVisible()
  await expect(page.locator('tbody tr')).toHaveCount(2)
  await page.getByLabel('Format name').fill('Wrapped branch')
  await expect(page.getByText('Save this format')).toBeEnabled()
})

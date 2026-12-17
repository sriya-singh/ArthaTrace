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
  await expect(page.getByText(/Check date format/)).toBeVisible()
  await expect(page.getByText('Update format')).toBeDisabled()
  await input.setInputFiles(await file('25/12/2026',true))
  await expect(page.getByLabel('Saved format')).toHaveValue('')
  await expect(page.getByText('Column mapping')).toBeVisible()
  await page.getByLabel('Saved format').selectOption({label:'Transit · v2'})
  page.once('dialog',d => d.accept())
  await page.getByText('Delete format').click()
  await expect(page.getByLabel('Saved format').locator('option')).toHaveCount(1)
})

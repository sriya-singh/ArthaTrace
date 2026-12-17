import { test, expect } from 'vitest'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { statement } from '../scripts/statement'

const base = [60000,-18000,-6600,-3600,-6300,-199,-1301,-3300]
const late = [60000,-18000,-8100,-4500,-6300,-249,-1551,-3800]
const early = [...base,-17700]
const expected = [early,early,[...early,-500,-500,1000],base,late,late]
const closing = [4000,7000,10000,30700,48200,65700]

test.each(['split','signed'] as const)('selectable rows and balances in %s', async layout => {
  const task = getDocument({data: await statement(layout), useSystemFonts:true})
  try {
    const pdf = await task.promise
    expect(pdf.numPages).toBe(6)
    for (const [index, amounts] of expected.entries()) {
      const page = await pdf.getPage(index + 1)
      const {items} = await page.getTextContent()
      const text = items.flatMap(item => 'str' in item ? [item.str.trim()] : []).filter(Boolean)
      const values = text.filter(token => /^-?\d+\.\d\d$/.test(token)).map(Number)
      let balance = closing[index - 1] ?? 1000
      expect(values).toEqual(amounts.flatMap(amount => {
        balance += amount
        return [layout === 'split' ? Math.abs(amount) : amount, balance]
      }))
      expect(text).toContain('Closing ' + closing[index].toFixed(2))
    }
  } finally {
    await task.destroy()
  }
})

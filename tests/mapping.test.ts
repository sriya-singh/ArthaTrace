import { expect, test } from 'vitest'
import { layoutFor, preview, validate } from '@/adapters/pdf/mapping'

function line(y:number, ...cells:string[]) {
  return cells.map((text,i) => ({text,page:1,x:.02+i*.18,y,width:.1,height:.02,transform:[]}))
}
const head = line(.1,'Date','Narration','Withdrawal Amt. (INR)','Deposit','Balance')
const page = [head,line(.2,'2026-10-01','Test','-','200','300'),line(.3,'2026-10-02','Train','20','-','280')]
const layout = layoutFor(head,page)

test('split columns, placeholders, balance checks and order', () => {
  const result = preview([page],layout,10)
  expect(result.issues).toEqual([])
  expect(result.rows.map(row => row.net)).toEqual(['200.00','-20.00'])
  const wrong = preview([page],{...layout,reverse:true},10)
  expect(wrong.issues.join()).toMatch(/Running balance mismatch/)
  expect(wrong.issues.join()).toMatch(/row order/)
})

test('reject duplicate roles, invalid combinations and crossing boundaries', () => {
  expect(validate({...layout,fields:['date','description','amount','amount']})).toMatch(/once/)
  expect(validate({...layout,fields:['date','description','debit','amount']})).toMatch(/debit/)
  expect(validate({...layout,cuts:[.7,.6,.8,.9]})).toMatch(/boundaries/)
})

test('multi-line headers cannot consume transactions', () => {
  expect(preview([page],{...layout,skip:1},10).error).toMatch(/hide/)
  const wrapped = [head,line(.13,'','Details','INR','INR','INR'),...page.slice(1)]
  expect(preview([wrapped],{...layout,skip:1},10).rows).toHaveLength(2)
})

test('invalid calendar dates cannot be accepted', () => {
  const invalid = [head,line(.2,'2026-02-29','Test','20','-','30')]
  expect(preview([invalid],layout,10).issues.join()).toMatch(/date format/)
})

test('review preserves source tokens and fixes are reversible across repeated previews', () => {
  const lines = [head,page[1],line(.28,'','','bad','--','280'),page[2]]
  const before = preview([lines],layout,10)
  expect(before.rows).toHaveLength(2)
  expect(before.review[0]).toMatchObject({line:3,page:1,issue:'Missing posting date'})
  const fixed = preview([lines],layout,10,{'1:3':{kind:'metadata'}})
  expect(fixed.metadata).toEqual(['1:3'])
  expect(fixed.review).toHaveLength(0)
  expect(preview([lines],layout,10)).toEqual(before)
})

test('only orphan descriptions can be explicitly merged into an adjacent payment', () => {
  const lines = [head,page[1], [{...page[1][1],text:'Payroll',y:.25}],page[2]]
  const off = {...layout,wrap:false}
  expect(preview([lines],off,10).review[0].canMerge).toBe(true)
  const merged = preview([lines],off,10,{'1:3':{kind:'merge'}})
  expect(merged.rows[0].description).toBe('Test Payroll')
  expect(merged.rows[0].tokens).toHaveLength(6)
  expect(preview([page],off,10,{'1:3':{kind:'merge'}}).rows).toHaveLength(2)
})

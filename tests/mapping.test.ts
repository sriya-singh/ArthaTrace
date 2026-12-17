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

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

test('wrapped branch label, single-line repeat and aligned headerless continuation keep all payments', () => {
  const item = (text:string,x:number,y:number) => ({text,x,y,width:.05,height:.02,page:1,transform:[]})
  const header = ['Tran Date','Chq No','Particulars','Debit','Credit','Balance','Init.'].map((text,i)=>item(text,.02+i*.14,.1))
  const br = [item('Br',.86,.13)]
  const payment = (day:number) => [item('2026-11-0'+day,.02,.2),item('Test',.30,.2),item('10',.44,.2),item(String(100-day*10),.72,.2)]
  const first = [header,br,payment(1)]
  const format = layoutFor(header,first)
  expect(format.skip).toBe(1)
  const repeated = [item('Tran',.02,.1),item('Date',.08,.1),...header.slice(1,6),item('Init. Br',.86,.1)]
  const result = preview([first,[repeated,payment(2)],[payment(3)]],format,10)
  expect(result.error).toBe('')
  expect(result.rows.map(r=>r.page)).toEqual([1,2,3])
  const changed = header.map(t=>({...t}))
  changed[3].text = 'Credit'
  changed[4].text = 'Debit'
  expect(preview([first,[changed,br,payment(2)]],format,10).error).toMatch(/Page 2/)
})

test('reuse page one boundaries across multiple headerless pages with leading text and damaged rows', () => {
  const fragment = [{...page[1][1],text:'Continued narration'}]
  const damaged = line(.15,'2026-10-02','Sample','???','-','290')
  const later = line(.25,'2026-10-03','Ride','10','-','270')
  const result = preview([[head,page[1]],[fragment,damaged,page[2]],[later]],layout,10)
  expect(result.error).toBe('')
  expect(result.rows.map(r => r.page)).toEqual([1,2,3])
  expect(result.review.map(r => r.issue)).toEqual(['Ambiguous continuation','Invalid debit'])
})

test('collect wrapped names around the posting line without mutating the PDF tokens', () => {
  const part = (text:string,y:number) => [{...page[1][1],text,y}]
  const lines = [head,part('North',.175),page[1],part('Market',.225),part('Branch',.275),page[2],part('Service',.325)]
  const result = preview([lines],layout,10)
  expect(result.review).toEqual([])
  expect(result.rows.map(r=>r.description)).toEqual(['North Test Market','Branch Train Service'])
  expect(result.rows[0].tokens.map(t=>t.text)).toContain('North')
  expect(preview([lines],{...layout,wrap:false},10).review).toHaveLength(4)
})

test('split words, mixed references and explicit alignment apply to the full statement', () => {
  const first = line(.2,'2026-10-01','SUP','-','200','300')
  const second = line(.26,'2026-10-02','STORE','20','-','280')
  const tail = [{...first[1],text:'ER',y:.23}]
  const lines = [head,first,tail,second]
  expect(preview([lines],{...layout,compact:true,alignment:'first'},10).rows[0].description).toBe('SUPER')
  expect(preview([lines],{...layout,compact:true,alignment:'last'},10).rows[1].description).toBe('ERSTORE')
  const mixed = [{...first[1],text:'Outlet',y:.23},{...first[1],x:.31,width:.028,text:'42',y:.23}]
  expect(preview([[head,first,mixed]],layout,10).rows[0].description).toBe('SUP Outlet 42')
  expect(preview([[head,first,[mixed[1]]]],layout,10).review).toHaveLength(1)
})

test('page breaks join description fragments in source order and preserve page evidence', () => {
  const bottom = page[1].map(t => ({...t,y:.92}))
  const top = (text:string,y:number) => [{...bottom[1],text,y,page:2}]
  const pages = [[head,bottom],[top('South',.06),top('Branch',.09),page[2]]]
  const result = preview(pages,layout,10)
  expect(result.rows.map(r => r.description)).toEqual(['Test South Branch','Train'])
  expect(result.rows[0].tokens.at(-1)?.page).toBe(2)
  expect(preview(pages,{...layout,wrap:false},10).review).toHaveLength(2)
  for (const text of ['100.00','2026-11-02']) {
    expect(preview([[head,bottom],[top(text,.06),page[2]]],layout,10).review).toHaveLength(1)
  }
})

test('last-line alignment moves trailing description to the next dated payment', () => {
  const part = [{...page[1][1],text:'Metro',y:.95}]
  const result = preview([[head,page[1],part],[page[2]]],{...layout,alignment:'last'},10)
  expect(result.rows.map(r=>r.description)).toEqual(['Test','Metro Train'])
})

test('collect all leading fragments across uneven line spacing and wide margins', () => {
  const top = (text:string,y:number) => [{...page[1][1],text,y,page:2}]
  const pages = [[head,page[1]],[top('South',.05),top('Branch',.14),top('Centre',.18),page[2]]]
  expect(preview(pages,layout,10).rows[0].description).toBe('Test South Branch Centre')
  expect(preview(pages,{...layout,pageBreak:'separate'},10).review).toHaveLength(3)
  expect(preview(pages,{...layout,pageBreak:'next'},10).rows[1].description).toBe('South Branch Centre Train')
})

test('auto keeps a new payment name with its own page even near both paper edges', () => {
  const prior = page[1].map(t => ({...t,y:.92}))
  const payment = page[2].map(t => ({...t,y:.19,page:2}))
  const part = (text:string,y:number) => [{...payment[1],text,y}]
  const leading = [part('New',.13),part('City',.16),payment]
  const result = preview([[head,prior],leading],layout,10)
  expect(result.rows.map(r => r.description)).toEqual(['Test','New City Train'])
  expect(result.rows[0].tokens.every(t => t.page === 1)).toBe(true)
  const mixed = preview([[head,prior],[part('Limited',.03),...leading]],layout,10)
  expect(mixed.rows.map(r => r.description)).toEqual(['Test Limited','New City Train'])
})

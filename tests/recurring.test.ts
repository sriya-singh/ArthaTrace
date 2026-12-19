import {test,expect} from 'vitest'
import {detectRecurring,expectedDate,decideRecurring,paymentType,paymentEntries} from '@/domain/recurring'
import {empty,memoryRepository} from '@/adapters/storage/memory'
import type {Tx} from '@/domain/ledger/explorer'
import {cashMonth} from '@/domain/cashflow'

const dates=['2024-01-31','2024-02-29','2024-03-31','2024-04-30','2024-05-31','2024-06-30']
function row(postedOn:string,paise:number,id=postedOn):Tx {
  return {id,postedOn,amountPaise:-paise,description:'POS/Example',merchant:'Example',merchantId:'service',
    category:'Entertainment',classification:{confirmed:true,via:'manual'},accountId:'a',batchId:'b',
    source:{format:'pdf',row:1,page:1},currency:'INR',fingerprint:id,reviewReasons:[]}
}
const payments=(amounts:number[])=>amounts.map((a,i)=>row(dates[i],a))
const report=(rows:Tx[],asOf=dates.at(-1)!)=>detectRecurring({rows},asOf)
test('F11 dates stay anchored through leap and non-leap February and a four-day shift',()=>{
  expect(expectedDate('2023-01-31',1)).toBe('2023-02-28')
  expect(expectedDate('2024-01-31',1)).toBe('2024-02-29')
  expect(expectedDate('2024-01-31',2)).toBe('2024-03-31')
  const rows=payments([10000,10000,10000])
  rows[1].postedOn='2024-03-04'
  rows[1].merchant='Example Plus'
  expect(report(rows.reverse(),dates[2]).series[0].cycles.map(c=>c.expected)).toEqual(dates.slice(0,3))
  rows[1].postedOn='2024-03-05'
  expect(report(rows).series).toHaveLength(0)
})
test('F11 closest unused row, duplicate pages and equal distance ties require review',()=>{
  const rows=payments([10000,10000,12000])
  const duplicate={...rows[1],id:'dup',source:{...rows[1].source,page:2}}
  const duplicateReport=report([...rows,duplicate])
  expect(duplicateReport.series[0].issues).toContain('Equally close payments')
  expect(duplicateReport.series[0].cycles).toHaveLength(3)
  expect(duplicateReport.overlaps).toHaveLength(0)
  expect(duplicateReport.series[0].prices).toHaveLength(0)
  const w={...empty(),rows:[...rows,duplicate]}
  const input={type:'series' as const,seriesId:duplicateReport.series[0].id,date:dates[0],asOf:dates[2]}
  expect(()=>decideRecurring(w,{...input,action:'confirm'})).toThrow()
  decideRecurring(w,{...input,action:'subscription'})
  const updated=detectRecurring(w,dates[2]).series[0]
  expect(paymentType(updated)).toBe('subscription')
  expect(updated.issues).toContain('Equally close payments')
  expect(updated.prices).toHaveLength(0)
  expect(cashMonth(w,'2024-03').facts.commitments.value).toBe(0)
  const closest=report([...rows,row('2024-03-01',9999,'extra')]).series[0]
  expect(closest.cycles[1].row.id).toBe(rows[1].id)
  expect(closest.issues).toHaveLength(1)
})
test('F11 missing cycles, groceries, intermediaries and refunds never create spurious increases',()=>{
  const rows=payments([10000,10000,12000])
  for(const patch of [{category:'Groceries'},{merchant:'Razorpay'},{link:{type:'transfer' as const,id:'peer'}}])
    expect(report(rows.map(r=>({...r,...patch}))).series).toHaveLength(0)
  const variable=report(rows.map(r=>({...r,category:'Utilities'}))).series[0]
  expect(variable.variable).toBe(true)
  expect(variable.prices).toEqual([])
  const refund:Tx={...row(dates[3],-12000),link:{id:rows[2].id,type:'refund'}}
  expect(report([...rows,refund],dates[2]).series).toHaveLength(1)
  expect(report([...rows,refund],dates[3]).series).toHaveLength(0)
  const missing=report([...payments([10000,10000,10000]),row(dates[4],15000)],dates[4]).series[0]
  expect(missing.gaps).toEqual([dates[3]])
  expect(missing.prices).toEqual([])
  expect(report([rows[0],rows[2],row(dates[3],15000)]).series).toEqual([])
})
test('F11 thresholds, provisional changes, sustained evidence and later independent price events',()=>{
  const rows=payments([19900,19900,24900,24900,30000,30000])
  const early=report(rows,dates[2]).series[0]
  expect(early.prices[0]).toMatchObject({prior:19900,current:24900,delta:5000,annual:60000,bps:2513,sustained:false})
  expect(early.prices[0].rows).toHaveLength(3)
  expect(report(rows).series[0].prices.map(p=>p.sustained)).toEqual([true,true])
  for(const prices of [[10000,10000,10999],[50000,50000,52499],[10000,12000,16000],[10000,10000,13000,10000]])
    expect(report(payments(prices)).series[0].prices).toHaveLength(0)
  expect(report(payments([50000,50000,52500])).series[0].prices).toHaveLength(1)
  const w={...empty(),rows}
  decideRecurring(w,{seriesId:early.id,date:dates[2],type:'price',action:'dismiss',asOf:dates[2]})
  const prices=detectRecurring(w,dates[5]).series[0].prices
  expect(prices[0].decision?.action).toBe('dismiss')
  expect(prices[1].decision).toBeUndefined()
})
test('F11 manually separated plans, overlap decision, stable subscription and reversible commitments',async()=>{
  const a=payments([10000,10000,10000])
  const b=['2024-01-10','2024-02-10','2024-03-10'].map(d=>row(d,12000))
  const repo=memoryRepository([{id:'a',alias:'Example',currency:'INR'}])
  await repo.commitBatch(0,{id:'b',accountId:'a',start:'2024-01-01',end:'2024-03-31'},[...a,...b])
  const asOf=dates[2]
  const current=async()=>detectRecurring(await repo.load(),asOf)
  const initial=await current()
  expect(initial.overlaps).toHaveLength(0)
  expect(initial.series[0].issues.length).toBeGreaterThan(0)
  await repo.decideRecurring(1,{seriesId:initial.series[0].id,asOf,date:b[0].postedOn,type:'split',action:'split',txIds:b.map(r=>r.id),plan:'Second'})
  const split=await current()
  expect(split.overlaps).toHaveLength(1)
  const o=split.overlaps[0]
  await repo.decideRecurring(2,{seriesId:o.id,asOf,date:o.date,type:'overlap',action:'confirm'})
  expect((await current()).overlaps[0].decision?.action).toBe('confirm')
  const main=split.series.find(s=>!s.plan)!
  await repo.decideRecurring(3,{seriesId:main.id,asOf,date:dates[0],type:'series',action:'subscription'})
  expect(cashMonth(await repo.load(),'2024-03').facts.commitments.value).toBe(10000)
  await expect(repo.decideRecurring(3,{undo:'bad'})).rejects.toThrow('Stale revision')
  for(let revision=4;revision<7;revision++)
    await repo.decideRecurring(revision,{undo:(await repo.load()).recurring!.at(-1)!.id})
  expect((await current()).series).toHaveLength(1)
  expect((await repo.load()).recurring).toEqual([])
})

test('F11 lower prices are informational and keep their signed annual effect',()=>{
  const rows=payments([24900,24900,19900,19900])
  expect(report(rows,dates[2]).series[0].prices[0]).toMatchObject({delta:-5000,annual:-60000,sustained:false})
  expect(report(rows,dates[3]).series[0].prices[0].sustained).toBe(true)
})

test('F11 categorized payments fill gaps without duplicates, lookahead or false schedules',()=>{
  const classified=[
    {...row(dates[0],24000,'r'),merchant:undefined,merchantId:undefined,category:'Housing',subcategory:'Rent',description:'UPI/P2P/Example'},
    {...row(dates[1],9000,'e'),category:'Debt payments',subcategory:'Loan instalments',merchantId:'loan'},
    {...row(dates[2],6000,'v'),category:'Utilities',subcategory:'Electricity',merchantId:'bill'},
    {...row(dates[2],4400,'p'),category:'Recurring payments',merchantId:'other'},
    {...row(dates[3],5000,'late'),category:'EMI',merchantId:'later'}
  ]
  const sub=payments([1000,1000,1000]).map(r=>({...r,subcategory:'Streaming'}))
  const w={...empty(),rows:[...classified,...sub]}
  const result=detectRecurring(w,dates[2])
  expect(result.series).toHaveLength(1)
  expect(result.tagged).toHaveLength(4)
  const entries=[...result.series,...result.tagged].flatMap(s=>paymentEntries(s))
  expect(entries.map(e=>e.type)).toEqual(['subscription','subscription','subscription','rent','emi','variable','regular'])
  expect(new Set(entries.map(e=>e.row.id)).size).toBe(7)
  const rent=result.tagged[0]
  decideRecurring(w,{seriesId:rent.id,date:dates[0],asOf:dates[2],type:'series',action:'emi'})
  expect(paymentEntries(detectRecurring(w,dates[2]).tagged[0])[0].type).toBe('emi')
})

test('F11 separates receipts from charges by account and direction, without expense alerts',()=>{
  const charges=payments([5000,5000,5000])
  const receipts=payments([-10000,-10000,-18000]).map(r=>({...r,id:'in'+r.id,category:'Income'}))
  const rows=[...charges,...receipts]
  const result=report(rows,dates[2])
  expect(result.series).toHaveLength(2)
  expect(result.overlaps).toHaveLength(0)
  const income=result.series.find(s=>s.rows[0].amountPaise>0)!
  expect(income.prices).toHaveLength(0)
  expect(paymentEntries(income).map(e=>e.row.amountPaise)).toEqual([10000,10000,18000])
  expect(report(receipts,dates[1]).series).toHaveLength(0)
  expect(report(receipts.map((r,i)=>({...r,accountId:i===2?'other':'a'}))).series).toHaveLength(0)
  const w={...empty(),rows}
  decideRecurring(w,{asOf:dates[2],seriesId:income.id,type:'series',date:dates[0],action:'dismiss'})
  expect(detectRecurring(w,dates[2]).series.filter(s=>!s.decision).map(s=>s.rows)).toEqual([charges])
})

test('F11 recognizes repeated credit sources with changing references and excludes reversals and weak sources',()=>{
  const credits=payments([-50000,-50000,-50000]).map((r,i)=>({...r,merchant:undefined,merchantId:undefined,
    category:undefined,description:'NEFT/Example Studio/'+(123456+i)}))
  expect(report(credits).series[0].name).toBe('NEFT EXAMPLE STUDIO')
  for(const description of ['UPI/CR/123456','REFUND Example','SELF TRANSFER Example'])
    expect(report(credits.map(r=>({...r,description}))).series).toHaveLength(0)
})

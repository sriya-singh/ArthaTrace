import {test,expect} from 'vitest'
import {cashMonth,explainDelta,periods} from '@/domain/cashflow'
import type {Tx} from '@/domain/ledger/explorer'

function tx(id:string,group:string,amountPaise:number,category?:string):Tx {
  return {id,category:category??(group==='income'?'Income':group==='investment'?'Investment':undefined),amountPaise,postedOn:'2026-11-05',currency:'INR',accountId:'a',batchId:'b',
    fingerprint:id,source:{format:'pdf',row:1},reviewReasons:[],classification:{via:'manual',confirmed:true}}
}
const batch={id:'b',accountId:'a',start:'2026-10-01',end:'2026-11-30',partial:false,status:'Verified'}
const data=(rows:Tx[])=>({revision:2,accounts:[{id:'a',alias:'Account',currency:'INR' as const}],batches:[batch],rows})
test('F10 golden comparison traces all changes and rates to the paise',()=>{
  const fixture=data(['10','11'].flatMap(m=>{
    const values=m==='10'?[18000,6600,3600,6300,1500,3300]:[18000,8100,4500,6300,1800,3800]
    return [tx(m+'credit','income',6000000),...values.map((n,i)=>tx(m+'-'+i,'expense',-n*100,
      ['Rent','Food','Transport','EMI','Recurring digital services','Other'][i]))].map(r=>({...r,postedOn:'2026-'+m+'-01'}))
  }))
  const oct=cashMonth(fixture,'2026-10'),nov=cashMonth(fixture,'2026-11','',12750000)
  expect(oct.facts.spending.value).toBe(3930000)
  expect(nov.facts.spending.value).toBe(4250000)
  expect(nov.facts.rate.value).toBe(2917)
  expect(nov.facts.coverage.value).toBe(3)
  const delta=explainDelta(oct,nov)
  expect(delta.complete).toBe(true)
  expect(delta.residual).toBe(0)
  expect(delta.change).toMatchObject({value:-320000,revision:2,sourceIds:['b']})
  expect(delta.lines.map(l=>l.impact.value)).toEqual([-150000,-90000,-50000,-30000,0,0,0])
  expect(delta.change.txIds).toHaveLength(14)
})
test('F10 mixed movements reconcile, refunds follow posting date and splits trace allocated amounts',()=>{
  const fixture=data([
    {...tx('split','expense',-10001),split:[{category:'Food',paise:4000},{category:'Travel',paise:6001}]},
    {...tx('refund','refund',201,'Food'),link:{type:'refund',id:'old'}},
    {...tx('old','expense',-500,'Food'),postedOn:'2026-10-01'},
    {...tx('move','transfer',-100),link:{type:'transfer',id:'outside'}},
    tx('debit','unresolved',-99),tx('add','investment',-500),tx('out','investment',300),tx('credit','income',12000)
  ])
  const month=cashMonth(fixture,'2026-11')
  expect(month.category('Food').value).toBe(3799)
  expect(month.facts.cash.value).toBe(1700)
  expect(month.facts.unresolved.value).toBe(-99)
  expect(month.facts.transfers.value).toBe(-100)
  expect(month.facts.withdrawals.value).toBe(300)
  expect(month.facts.movement.value).toBe(1801)
  expect(explainDelta(cashMonth(fixture,'2026-10'),month).complete).toBe(false)
})
test('F10 missing months differ from zero spending, gaps and account changes block explanations',()=>{
  const fixture=data([])
  expect(cashMonth(fixture,'2026-10').facts.spending.value).toBe(0)
  expect(cashMonth(fixture,'2026-10').facts.rate.value).toBeNull()
  expect(cashMonth(fixture,'2026-12').facts.spending.value).toBeNull()
  fixture.batches.push({...batch,id:'c',accountId:'s',start:'2027-01-01',end:'2027-01-31'})
  fixture.accounts.push({id:'s',alias:'Second',currency:'INR'})
  expect(periods(fixture,'')).toEqual(['2026-10','2026-11','2026-12','2027-01'])
  expect(cashMonth(fixture,'2026-10').incomplete).toEqual(['Second'])
  expect(cashMonth(fixture,'2026-10','a').incomplete).toEqual([])
  fixture.batches[0].partial=true
  expect(cashMonth(fixture,'2026-10','a').incomplete).toEqual(['Account'])
})
test('F10 signed offsets remain visible and sums fail safely',()=>{
  const fixture=data([{...tx('x','expense',-101,'Books'),postedOn:'2026-10-04'},tx('y','expense',-200,'Rent')])
  const change=explainDelta(cashMonth(fixture,'2026-10'),cashMonth(fixture,'2026-11'))
  expect(change.lines.map(l=>l.impact.value)).toEqual([-200,101,0])
  expect(change.residual).toBe(0)
  expect(()=>cashMonth(data([tx('a','income',Number.MAX_SAFE_INTEGER),tx('b','income',1)]),'2026-11')).toThrow('safe range')
})

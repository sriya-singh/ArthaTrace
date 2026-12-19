import {expect,test,vi} from 'vitest'
import {classificationEngine,matcher,type Merchant} from '@/domain/merchants'
import {normalizationVersion,paymentFacts} from '@/domain/classification'
import type {Tx} from '@/domain/ledger/explorer'

function payment(description:string):Tx {
  return {id:'t',accountId:'a',batchId:'b',amountPaise:-5000,currency:'INR',postedOn:'2026-01-01',
    description,classification:{via:'unknown',confirmed:false},reviewReasons:[],
    fingerprint:'sample',source:{format:'pdf',row:1}}
}
function rule(name:string,categoryId='Groceries'):Merchant {
  return {id:name,version:2,name,categoryId,aliases:[],enabled:true,train:false}
}
const directory=(...merchants:Merchant[])=>({mode:"demo" as const,merchants,categories:[]})

test('F7 user alias shadows default, keeps provenance, and never overrides a decision',()=>{
  const custom={...rule('Local market'),aliases:['Ｍｅｔｒｏ']}
  const match=matcher(directory(custom))
  const r=payment('POS/123456/METRO')
  expect(match(r)).toBe(true)
  expect(r.classification).toMatchObject({via:'user_rule',ruleId:custom.id,ruleVersion:2,channel:'POS',matchedAlias:'METRO',normalizationVersion:1})
  expect(normalizationVersion).toBe(1)
  expect(()=>matcher(directory(custom,rule('Metro')))).toThrow('already matches')
  r.classification={confirmed:true,via:'manual'}
  expect(matcher(directory())(r)).toBe(false)
  expect(r.category).toBe('Groceries')
})
test('F7 token boundaries, service specificity, digits, and competing exact rules',()=>{
  const d=directory(rule('Orchid','Dining'),rule('Orchid Market 24'),rule('Linden','Shopping'))
  const classify=classificationEngine(d)
  expect(classify(payment('UPI/P2M/123456/ＯＲＣＨＩＤ Market 24 East')).exact?.merchant.name).toBe('Orchid Market 24')
  expect(classify(payment('POS/Orchids')).exact).toBeUndefined()
  const conflict=classify(payment('Orchid Linden'))
  expect(conflict.exact).toBeUndefined()
  expect(conflict.choices).toHaveLength(2)
  const overlap=classificationEngine(directory(rule('North Orchid'),rule('Orchid Market')))
  expect(overlap(payment('North Orchid Market')).reason).toBe('Conflicting merchant rules')
  expect(classify(payment('Metro Rail')).exact?.alias).toBe('METRO RAIL')
})
test('F7 weak evidence does not force categories or model predictions',()=>{
  const predict=vi.fn()
  const classify=classificationEngine(directory(...['Amazon','Razorpay','Metro','Cash Withdrawal'].map(n=>rule(n))),predict)
  for(const text of ['Amazon','POS/AMAZON','UPI/P2P/Metro','ATM CASH WITHDRAWAL','PAYU','RAZORPAY','NEFT/123456/JANE EXAMPLE']) {
    const result=classify(payment(text))
    expect(result.exact).toBeUndefined()
    expect(result.choices).toEqual([])
  }
  expect(predict).not.toHaveBeenCalled()
  expect(paymentFacts(payment('POS/AMAZON')).category).toBe('Uncategorized')
  for(const channel of ['UPI','POS','NEFT','IMPS','ACH']) expect(paymentFacts(payment(channel+'/123456/Metro')).channel).toBe(channel)
})
test('F7 ranked spelling evidence precedes optional model and stays unassigned',()=>{
  const prediction={via:'local_ml' as const,modelId:'local',version:3,score:0.7,scoreDirection:'higher' as const,category:'Other'}
  const predict=vi.fn(()=>prediction)
  const d=directory(rule('Orchid Market'),rule('Orchid Markets','Shopping'))
  const classify=classificationEngine(d,predict)
  const r=payment('POS/Orchd Market')
  const result=classify(r)
  expect(result.choices[0]).toMatchObject({via:'fuzzy',source:'user_rule',scoreDirection:'lower',merchant:{id:'Orchid Market'}})
  expect(result.choices[0].distance!).toBeLessThanOrEqual(result.choices[1].distance!)
  expect(result.reason).toBe('Multiple possible categories')
  expect(matcher(d)(r)).toBe(false)
  expect(r.category).toBeUndefined()
  expect(predict).not.toHaveBeenCalled()
  expect(classify(payment('POS/Unrelated Cinema')).model).toEqual(prediction)
})

test('Income rules apply to credits only, spending rules apply to debits only',()=>{
  const match=matcher(directory(rule('Example Studio','Income/Salary'),rule('Example Store')))
  const credit={...payment('Example Studio'),amountPaise:5000}
  expect(match(credit)).toBe(true)
  expect(credit).toMatchObject({category:'Income',subcategory:'Salary'})
  expect(match(payment('Example Studio'))).toBe(false)
  expect(match({...payment('Example Store'),amountPaise:5000})).toBe(false)
})

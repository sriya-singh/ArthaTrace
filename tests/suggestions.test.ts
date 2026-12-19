import {expect,test} from 'vitest'
import {merchantName} from '@/domain/merchantNames'
import {matcher,plan,suggestions,type Merchant} from '@/domain/merchants'
import type {Tx} from '@/domain/ledger/explorer'

function debit(description:string):Tx {
  return {id:crypto.randomUUID(),accountId:'a',batchId:'b',description,amountPaise:-15000,
    postedOn:'2026-02-01',source:{format:'pdf',row:1},currency:'INR',    fingerprint:'example',reviewReasons:[],classification:{via:'unknown',confirmed:false}}
}
const shop:Merchant={id:'shop',version:1,name:'Balaji Market',aliases:['BALAJI STORE'],categoryId:'Groceries',enabled:true,train:false}
test('repeated merchant extraction across bank references preserves store digits and distinct services',()=>{
  const rows=['UPI/P2M/123456789012/BALAJI STORE/test@upi','POS 999999 Balaji Store','UPI/DR/123456/Store 24','POS/Store 24/567890',
    'Swiggy','UPI/DR/987654/Swiggy Instamart','POS/Swiggy Instamart','ONE OFF'].map(debit)
  const hints=suggestions(rows,[])
  expect(hints.map(h=>[h.name,h.count])).toEqual([['BALAJI STORE',2],['STORE 24',2],['SWIGGY INSTAMART',2]])
  expect(suggestions([debit('Swiggy'),debit('Zomato')],[])).toEqual([])
  expect(merchantName('UPI-ZOMATO-ZOMATO@BANK-ABCD0001234-123456789012')).toMatchObject({name:'ZOMATO'})
  expect(merchantName('POS 123456 STARBUCKS BENGALURU')).toMatchObject({name:'STARBUCKS'})
})
test('weak descriptions, ambiguous brands and protected entries do not become suggestions',()=>{
  const weak=['UPI/P2P/123456/JANE EXAMPLE','NEFT/123456/JANE EXAMPLE','RAZORPAY','UPI/P2M/RAZORPAY/HDFC BANK',
    'ATM CASH WITHDRAWAL','UPI/999999/user@example','UPI/ZOMATO/BLINKIT','EMI','SALARY','UPI/P2P/123456/Swiggy']
  const rows=[...weak,...weak].map(debit)
  rows.push({...debit('Swiggy'),amountPaise:500},{...debit('Swiggy'),classification:{via:'manual',confirmed:true}},
    {...debit('Zomato'),source:{format:'manual',row:1}},{...debit('Netflix'),merchant:'Example'})
  expect(suggestions(rows,[])).toEqual([])
  expect(merchantName('Amazon')).toEqual({name:'AMAZON'})
})
test('accepted aliases use the same extraction on previous and future rows; disabled rules stay suppressed',()=>{
  const rows=['UPI/123456/Balaji Store/Payment','POS/BALAJI STORE/BANGALORE'].map(debit)
  const before=structuredClone(rows)
  const result=plan({merchants:[],categories:[],pending:0},rows,{type:'save',merchant:shop,apply:true})
  expect(rows).toEqual(before)
  expect(result.affected).toHaveLength(2)
  expect(suggestions(rows,[shop])).toEqual([])
  const future=debit('UPI/P2M/789654/BALAJI STORE')
  expect(matcher(result.next)(future)).toBe(true)
  expect(future.merchant).toBe('Balaji Market')
  const disabled={...shop,enabled:false}
  expect(suggestions(rows,[disabled])).toEqual([])
  expect(matcher({merchants:[disabled],categories:[]})(rows[0])).toBe(false)
})

test('learn repeated phrases from the statement and retain exact variants as aliases',()=>{
  const rows=['POS/456789/NORTH AURORA BOOKS','UPI/345678/NEW AURORA BOOKS','UPI/111111/MAGPIE'].map(debit)
  const hints=suggestions(rows,[])
  expect(hints).toHaveLength(1)
  expect(hints[0]).toMatchObject({name:'AURORA BOOKS',count:2,aliases:['NORTH AURORA BOOKS','NEW AURORA BOOKS']})
  expect(suggestions(rows,[],'magpe')[0].name).toBe('MAGPIE')
  expect(suggestions([debit('POS/AURORA AURORA')],[])).toHaveLength(0)
})

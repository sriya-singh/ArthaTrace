import {expect,test} from 'vitest'
import {memoryRepository} from '@/adapters/storage/memory'
import {trainingLabels,type Decision} from '@/domain/review'
import type {Tx} from '@/domain/ledger/explorer'

const decision:Decision={id:'decision',txId:'a',categoryId:'Groceries',merchant:'Cedar Market',earlier:false,train:false,remember:false}
function row(id:string,description='POS/123456/CEDAR MART'):Tx {
  return {id,accountId:'account',batchId:id,source:{format:'pdf',row:1},postedOn:'2026-10-01',
    amountPaise:-50000,currency:'INR',description,fingerprint:id,classification:{via:'unknown',confirmed:false},reviewReasons:[]}
}
const batch=(id:string)=>({id,accountId:'account'})
async function setup(){
  const repo=memoryRepository([{id:'account',alias:'Test',currency:'INR'}])
  await repo.commitBatch(0,batch('a'),[row('a')])
  await repo.commitBatch(1,batch('b'),[row('b','UPI/999999/CEDAR MART')])
  return repo
}
test('F8 default only confirms one entry and creates no rule or training example',async()=>{
  const repo=await setup()
  await repo.review(2,decision)
  const w=await repo.load()
  expect(w.rows.map(r=>r.category)).toEqual(['Groceries',undefined])
  expect(w.merchants).toHaveLength(0)
  expect(trainingLabels(w.feedback)).toEqual([])
  expect(w.feedback[0]).toMatchObject({scope:'single',train:false,remember:false})
  await expect(repo.review(2,decision)).rejects.toThrow('Stale revision')
})
test('F8 remember and apply are independent, undo removes consent, new rule and dependent models',async()=>{
  const repo=await setup()
  await repo.review(2,{...decision,remember:true,train:true})
  await repo.commitBatch(3,batch('new'),[row('new')])
  let w=await repo.load()
  expect(w.rows.map(r=>r.category)).toEqual(['Groceries',undefined,'Groceries'])
  expect(w.pending).toBe(2)
  expect(trainingLabels(w.feedback)).toEqual([{id:'decision',merchant:'CEDAR MARKET',categoryId:'Groceries'}])
  await repo.saveCandidate(4,{id:'v1'})
  await repo.activateModel(5,'v1')
  await repo.change(6,{type:'undo'})
  w=await repo.load()
  expect(w.pending).toBe(0)
  expect(w.merchants).toHaveLength(0)
  expect(w.feedback).toHaveLength(0)
  expect(w.rows.find(r=>r.id==='new')?.merchant).toBeUndefined()
  expect(w.activeModelId).toBeUndefined()
  expect(w.candidates).toHaveLength(0)
  await repo.commitBatch(7,batch('later'),[row('later')])
  expect((await repo.load()).rows.at(-1)?.merchant).toBeUndefined()
})
test('F8 group review skips deferred and confirmed payments and withdrawal survives undo',async()=>{
  const repo=await setup()
  await repo.review(2,{txId:'b',skip:true})
  await repo.commitBatch(3,batch('other'),[row('other')])
  await repo.review(4,{...decision,earlier:true,train:true})
  let w=await repo.load()
  expect(w.rows.map(r=>r.category)).toEqual(['Groceries',undefined,'Groceries'])
  expect(w.merchants).toHaveLength(0)
  expect(trainingLabels(w.feedback)).toHaveLength(1)
  await repo.saveCandidate(5,{id:'v1'})
  await repo.review(6,{withdraw:decision.id})
  w=await repo.load()
  expect(trainingLabels(w.feedback)).toHaveLength(0)
  expect(w.pending).toBe(0)
  expect(w.candidates).toHaveLength(0)
  await repo.change(7,{type:'undo'})
  expect((await repo.load()).rows.map(r=>r.category)).toEqual(['Uncategorized',undefined,'Uncategorized'])
  await repo.change(8,{type:'undo'})
  expect((await repo.load()).rows[1].reviewSkipped).toBeFalsy()
})
test('F8 split suspends feedback, undo restores consent and batch removal clears dependent counts',async()=>{
  const repo=await setup()
  await repo.review(2,{...decision,train:true})
  await repo.change(3,{type:'edit',id:'a',values:{amountPaise:-50000,reason:'',split:[
    {category:'Food',paise:25000},{category:'Shopping',paise:25000}
  ]}})
  expect((await repo.load()).pending).toBe(0)
  await repo.change(4,{type:'undo'})
  expect((await repo.load()).pending).toBe(1)
  await repo.change(5,{type:'remove',id:'a'})
  expect((await repo.load()).pending).toBe(0)
})
test('F8 refuses unsafe training inputs and conflicting alias writes atomically',async()=>{
  const repo=await setup()
  await repo.commitBatch(2,batch('weak'),[row('weak','UPI/P2P/Example')])
  await expect(repo.review(3,{...decision,txId:'weak',train:true})).rejects.toThrow('identifiable')
  await repo.saveMerchant(3,{id:'local',name:'Metro',aliases:[],version:1,enabled:true,train:false,categoryId:'Transport'})
  await expect(repo.review(4,{...decision,merchant:'Metro',remember:true})).rejects.toThrow('different category')
  expect((await repo.load()).feedback).toHaveLength(0)
})

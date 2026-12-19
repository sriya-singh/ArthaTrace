import {test,expect} from 'vitest'
import {memoryRepository} from '@/adapters/storage/memory'
import {allocations,flags,type Edit} from '@/domain/ledger/explorer'
import {createKeys,pack,unpack} from '@/adapters/storage/protection'

async function setup(){
  const repo=memoryRepository()
  await repo.addAccount(0,'Synthetic')
  const accountId=(await repo.load()).accounts[0].id
  const id=crypto.randomUUID()
  const row={id:crypto.randomUUID(),batchId:id,accountId,postedOn:'2026-10-01',currency:'INR',amountPaise:-250000,
    balancePaise:50000,category:'Shop',fingerprint:'test',source:{format:'pdf',row:1,page:1},
    classification:{via:'manual',confirmed:true},reviewReasons:[] as string[]} as const
  await repo.commitBatch(1,{id,accountId,format:'pdf',start:row.postedOn,end:row.postedOn,fileHash:'example',count:1,
    partial:false,status:'Verified',totals:{opening:300000,closing:50000}},[row])
  return {repo,row}
}
const expense:Edit={amountPaise:-250000,reason:''}
test('exact allocations persist with one movement and undo restores category',async()=>{
  const {repo,row}=await setup()
  const split=[150000,60000,39900].map((paise,i)=>({category:'Part '+i,paise}))
  const edit=()=>repo.change(2,{type:'edit',id:row.id,values:{...expense,split}})
  await expect(edit()).rejects.toThrow('total')
  split[2].paise=40000
  await edit()
  const w=await repo.load()
  expect(w.rows).toHaveLength(1)
  expect(allocations(w.rows[0]).reduce((n,a)=>n+a.paise,0)).toBe(250000)
  expect(w.rows[0].category).toBeUndefined()
  const {meta,key}=await createKeys('example synthetic key')
  meta.revision=w.revision
  expect((await unpack(meta,key,await pack(meta,key,w))).rows[0].split).toEqual(split)
  await repo.change(3,{type:'undo'})
  expect((await repo.load()).rows[0]).toEqual(row)
})
test('corrections require audit and undo restores balance checks',async()=>{
  const {repo,row}=await setup()
  const edit=(reason:string)=>repo.change(2,{type:'edit',id:row.id,values:{...expense,amountPaise:-240000,reason}})
  await expect(edit('')).rejects.toThrow('reason')
  await edit('Synthetic correction')
  const w=await repo.load()
  expect(w.batches[0].status).toBe('Mismatch')
  expect(w.rows[0].originalPaise).toBe(-250000)
  await repo.change(3,{type:'undo'})
  const restored=await repo.load()
  expect(restored.rows[0].amountPaise).toBe(-250000)
  expect(restored.batches[0].status).toBe('Verified')
})
test('paired settlement reopens on removal, including feedback and model invalidation',async()=>{
  const {repo,row}=await setup()
  await repo.change(2,{type:'cash',date:row.postedOn,description:'Synthetic',category:'',amountPaise:250000})
  const other=(await repo.load()).rows[1]
  await repo.change(3,{type:'edit',id:row.id,values:{...expense,link:{id:other.id,type:'settlement'}}})
  expect((await repo.load()).rows[1].link?.id).toBe(row.id)
  await repo.recordFeedback(4,{id:'f',txId:row.id})
  await repo.saveCandidate(5,{id:'m'})
  await repo.activateModel(6,'m')
  await repo.change(7,{type:'remove',id:row.batchId})
  const w=await repo.load()
  expect(w.rows[0].classification.confirmed).toBe(false)
  expect(w.rows[0].link).toBeUndefined()
  expect(w.activeModelId).toBeUndefined()
  expect(w.feedback).toHaveLength(0)
})
test('cash duplicate and multiple refunds above the original purchase',async()=>{
  const {repo,row}=await setup()
  for(const [i,amountPaise] of [-250000,200000,60000].entries())
    await repo.change(2+i,{type:'cash',date:row.postedOn,description:'Sample',category:'',amountPaise})
  const w=await repo.load()
  expect(flags(w.rows).get(row.id)).toContain('Possible cash duplicate')
  for(const [i,r] of w.rows.slice(2).entries()) await repo.change(5+i,{type:'edit',id:r.id,
    values:{amountPaise:r.amountPaise,reason:'',link:{id:row.id,type:'refund'}}})
  const updated=await repo.load()
  expect(updated.rows[2].category).toBe('Shop')
  expect(flags(updated.rows).get(row.id)).toContain('Over-refunded')
})

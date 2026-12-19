import { expect, test } from 'vitest'
import {defaults} from '@/domain/scenario'
import { createKeys, exportBackup, pack, restoreBackup, unlockKey, unpack } from '@/adapters/storage/protection'
import { empty, memoryRepository } from '@/adapters/storage/memory'

const password = 'synthetic passphrase example'
test('authenticated vault binds the record, revision and key to its workspace',async()=>{
  const {meta,key} = await createKeys(password)
  const w = empty()
  const box = await pack(meta,key,w)
  await expect(unpack(meta,await unlockKey(meta,password),box)).resolves.toEqual(w)
  await expect(unlockKey(meta,password+'!')).rejects.toThrow()
  await expect(unpack(meta,key,{...box,ciphertext:(box.ciphertext[0]==='A'?'B':'A')+box.ciphertext.slice(1)})).rejects.toThrow()
  const id = crypto.randomUUID()
  await expect(unpack({...meta,recordId:id},key,{...box,id})).rejects.toThrow()
  await expect(unpack({...meta,revision:1},key,box)).rejects.toThrow()
})
test('backup rejects wrong password, unsupported versions, excessive work and truncation',async()=>{
  const file = await exportBackup(empty(),password)
  await expect(restoreBackup(file,password)).resolves.toEqual(empty())
  await expect(restoreBackup(file,password+'!')).rejects.toThrow()
  await expect(restoreBackup(file.slice(0,-9),password)).rejects.toThrow()
  for (const patch of [{iterations:999999999},{version:2},{id:crypto.randomUUID()}])
    await expect(restoreBackup(JSON.stringify({...JSON.parse(file),...patch}),password)).rejects.toThrow()
})
test('failed durable writes leave the original workspace active',async()=>{
  const repo = memoryRepository([],empty(),async()=>{throw new DOMException('Full','QuotaExceededError')})
  await expect(repo.addAccount(0,'Demo')).rejects.toThrow()
  expect(await repo.load()).toEqual(empty())
})

test('legacy vault rows and undo history retain categories, discard retired fields and require a fresh baseline',async()=>{
  const accountId=crypto.randomUUID()
  const w=empty()
  w.accounts.push({id:accountId,alias:'Synthetic',currency:'INR'})
  w.batches.push({id:'b',accountId,start:'2026-11-01',end:'2026-11-30',count:1,fileHash:'synthetic',status:'Verified',partial:false})
  w.categories=[{id:'old-income',name:'Income',archived:false},{id:'old-salary',parent:'old-income',name:'Salary',archived:false}]
  const legacy={id:'r',accountId,batchId:'b',postedOn:'2026-11-01',kind:'unresolved',amountPaise:10000,
    description:'Salary',currency:'INR' as const,fingerprint:'r',reviewReasons:[],source:{format:'pdf' as const,row:1},
    classification:{via:'manual' as const,confirmed:true}}
  w.rows.push({...legacy,category:'Income',subcategory:'Freelance'})
  w.edits=[[{...legacy,kind:'income'}]]
  w.scenarios=[{id:crypto.randomUUID(),name:'Plan',revision:0,account:accountId,period:'2026-11',stale:false,inputs:defaults}]
  const restored=await restoreBackup(await exportBackup(w,password),password)
  expect(restored.rows[0]).toMatchObject({category:'Income',subcategory:'Freelance'})
  expect(restored.edits?.[0][0]).toMatchObject({category:'Income',subcategory:'Salary'})
  expect(restored.scenarios?.[0].stale).toBe(true)
  expect(restored.rows[0]).not.toHaveProperty('kind')
  expect(restored.edits?.[0][0]).not.toHaveProperty('kind')
})

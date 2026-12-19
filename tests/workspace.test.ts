import { expect, test } from 'vitest'
import { memoryRepository } from '@/adapters/storage/memory'
import { createSession } from '@/app/session'

async function setup() {
  const repo = memoryRepository()
  await repo.addAccount(0, 'Test')
  const accountId = (await repo.load()).accounts[0].id
  const batch = { id: 'batch', accountId }
  const row = {
    id: 'tx', accountId, batchId: batch.id, postedOn: '2026-10-01',
    amountPaise: -50000, currency: 'INR', fingerprint: 'test',
    source: { format: 'pdf', row: 1 }, classification: { via: 'unknown', confirmed: false },
    reviewReasons: [] as string[],
  } as const
  return { repo, batch, row }
}

test('invalid second row aborts the entire batch without advancing revision', async () => {
  const { repo, batch, row } = await setup()
  const before = await repo.load()
  await expect(repo.commitBatch(1, batch, [row, {...row, id: 'other', amountPaise: 1.5}])).rejects.toThrow()
  expect(await repo.load()).toEqual(before)
  await expect(repo.commitBatch(1, batch, [row, row])).rejects.toThrow()
  expect(await repo.load()).toEqual(before)
})

test('one revision wins, snapshots are detached and undo removes the batch', async () => {
  const { repo, batch, row } = await setup()
  await repo.commitBatch(1, batch, [row])
  await expect(repo.addAccount(1, 'Stale')).rejects.toThrow('Stale')
  const copy = await repo.load()
  copy.rows[0].amountPaise = 0
  expect((await repo.load()).rows[0].amountPaise).toBe(-50000)
  await repo.undoBatch(2, batch.id)
  expect(await repo.load()).toMatchObject({revision: 3, rows: [], batches: []})
})

test('feedback blocks destructive undo, candidates are immutable and clear removes everything', async () => {
  const { repo, batch, row } = await setup()
  await repo.commitBatch(1, batch, [row])
  await repo.saveTemplate(2, {id:'layout'})
  await repo.saveMerchant(3, {id:'merchant',name:'Test market',categoryId:'Groceries',aliases:[],enabled:true,train:false,version:1})
  await repo.recordFeedback(4, {id:'label', txId:row.id})
  await expect(repo.undoBatch(5, batch.id)).rejects.toThrow('feedback')
  await repo.saveCandidate(5, {id:'model'})
  await expect(repo.saveCandidate(6, {id:'model'})).rejects.toThrow('Duplicate')
  await repo.activateModel(6, 'model')
  expect((await repo.load()).activeModelId).toBe('model')
  await repo.clearAll(7)
  expect(await repo.load()).toEqual({...await memoryRepository().load(), revision:8})
  repo.lock()
  await expect(repo.load()).rejects.toThrow('ended')
  await expect(repo.addAccount(8,'Late')).rejects.toThrow('ended')
})

test('locking during a pending update prevents stale UI publication', async () => {
  const store = createSession('private')
  const pending = store.getState().add('Example')
  store.getState().lock()
  expect(await pending).toBe(false)
  expect(store.getState()).toMatchObject({mode:'locked', accounts:[]})
})

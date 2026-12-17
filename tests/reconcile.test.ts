import { expect, test } from 'vitest'
import { checkLedger, reconcile, overlaps, parseTotals, type Movement } from '@/domain/ledger/reconcile'
import { memoryRepository } from '@/adapters/storage/memory'
import { transactions } from '@/features/import/statement'

const debit: Movement = {postedOn:'2026-10-01',amountPaise:-50000,balancePaise:4890000,description:'Cafe',source:{format:'pdf',page:1,row:4}}
const totals = {opening:4940000,closing:4890000}

test('exact INR running and closing differences, including the SRS error', () => {
  expect(reconcile([debit],totals).status).toBe('Verified')
  const report = reconcile([{...debit,balancePaise:4809000}],totals)
  expect(report.status).toBe('Mismatch')
  expect(report.differences[0]).toMatchObject({index:0,expected:4890000,reported:4809000,delta:-81000})
})

test('missing balances remain unavailable, gaps and omitted rows are checked', () => {
  const blank = {...debit,balancePaise:undefined}
  expect(reconcile([blank],totals).status).toBe('Unavailable')
  expect(reconcile([debit],{}).status).toBe('Unavailable')
  expect(reconcile([blank,debit],totals).status).toBe('Mismatch')
  expect(reconcile([debit],{...totals,debits:0}).status).toBe('Mismatch')
  expect(reconcile([debit],{...totals,closing:4840000}).status).toBe('Mismatch')
  expect(()=>reconcile([{...debit,postedOn:'2026-10-02'},debit],{})).toThrow(/order/)
  expect(()=>reconcile([{...blank,amountPaise:Number.MAX_SAFE_INTEGER},{...blank,amountPaise:1}],{})).toThrow(/safe/)
})

test('refund credit changes negative running balance and zero closing is present', () => {
  const values = parseTotals({opening:'500 DR',closing:'0',credits:'500',debits:''})
  expect(reconcile([{...debit,amountPaise:50000,balancePaise:0}],values).status).toBe('Verified')
})

test('one-to-one overlap candidates do not erase repeated legitimate charges', () => {
  expect(overlaps([debit,debit],[])).toEqual([undefined,undefined])
  expect(overlaps([debit,debit],[{...debit,id:'first'}])).toEqual([
    expect.objectContaining({existing:'first'}),undefined,
  ])
  expect(overlaps([{...debit,reference:'ABC',amountPaise:1}],[{...debit,id:'a',reference:'ABC'}])[0]?.reason).toMatch(/Conflicting/)
})

test('replay is account scoped and atomic, preserves identical rows, and undo permits reimport', async () => {
  const repo = memoryRepository()
  await repo.addAccount(0,'First')
  await repo.addAccount(1,'Second')
  const accounts = (await repo.load()).accounts
  async function save(index:number,revision:number,id:string) {
    const accountId = accounts[index].id
    await repo.commitBatch(revision,{accountId,id,fileHash:'synthetic'},await transactions([debit,debit],accountId,id))
  }
  await save(0,2,'a')
  await expect(save(0,3,'b')).rejects.toThrow(/already/)
  expect((await repo.load()).rows).toHaveLength(2)
  await save(1,3,'c')
  await repo.undoBatch(4,'a')
  await save(0,5,'d')
  expect((await repo.load()).rows).toHaveLength(4)
})

test('do not bridge gaps in statement coverage, but check adjacent periods',()=>{
  const later = {...debit,postedOn:'2026-12-01'}
  const first = {start:'2026-10-01',end:'2026-10-31'}
  const second = {start:'2026-12-01',end:'2026-12-31'}
  expect(checkLedger([debit,later],[first,second])).toMatchObject({gaps:1,differences:[]})
  expect(checkLedger([debit,later],[{...first,end:'2026-11-30'},second]).differences).toHaveLength(1)
})

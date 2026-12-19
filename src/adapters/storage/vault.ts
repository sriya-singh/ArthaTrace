import Dexie from 'dexie'
import { empty, memoryRepository } from './memory'
import { createKeys, encrypted, exportBackup, metadata, pack, unlockKey, unpack, type Meta, type RecordBox } from './protection'
import type { Workspace } from '@/application/repository'

const db = new Dexie('ArthaTraceVaults')
db.version(1).stores({vaults:'id',records:'id,&vaultId'})
const vaults = db.table<Meta,string>('vaults')
const records = db.table<RecordBox,string>('records')
export const listVaults = ()=>vaults.toCollection().primaryKeys()
function sameRecord<T extends Meta|RecordBox>(a:T,b:T) {
  return (Object.keys(a) as (keyof T)[]).every(field=>a[field]===b[field])
}
const channelName = 'arthatrace-lock'
function notify(id:string) {
  const channel = new BroadcastChannel(channelName)
  channel.postMessage(id)
  channel.close()
}

export async function deleteVault(id:string) {
  notify(id)
  await db.transaction('rw',vaults,records,async()=>{
    await records.where('vaultId').equals(id).delete()
    await vaults.delete(id)
  })
  db.close()
  await db.open()
  if (await vaults.get(id) || await records.where('vaultId').equals(id).count()) throw Error('Deletion failed')
}

export async function createVault(password:string,signal:AbortSignal,source:Workspace=empty()) {
  const {meta,key} = await createKeys(password)
  const initial = {...source,revision:0}
  const box = await pack(meta,key,initial)
  signal.throwIfAborted()
  await db.transaction('rw',vaults,records,async()=>{
    await vaults.add(meta)
    await records.add(box)
    signal.throwIfAborted()
  })
  return attach(metadata.parse(meta),encrypted.parse(box),key,initial)
}

export async function unlockVault(id:string,password:string,signal:AbortSignal) {
  const meta = metadata.parse(await vaults.get(id))
  if (meta.id!==id) throw Error('Invalid vault')
  const key = await unlockKey(meta,password)
  const box = encrypted.parse(await records.get(meta.recordId))
  const initial = await unpack(meta,key,box)
  signal.throwIfAborted()
  const active = attach(meta,box,key,initial)
  try {
    if (!sameRecord(metadata.parse(await vaults.get(id)),meta)) throw Error('Stale vault')
    signal.throwIfAborted()
    return active
  } catch(error) { active.repo.lock(); throw error }
}

function attach(meta:Meta,box:RecordBox,secret:CryptoKey,initial:Workspace) {
  let key:CryptoKey|undefined = secret
  const channel = new BroadcastChannel(channelName)
  let remote = false
  let onLock:()=>void = ()=>repo.lock()
  const repo = memoryRepository([],initial,async draft=>{
    if (!key) throw Error('Locked')
    const next = {...meta,revision:draft.revision}
    const sealed = await pack(next,key,draft)
    await db.transaction('rw',vaults,records,async()=>{
      const saved = metadata.parse(await vaults.get(meta.id))
      const previous = encrypted.parse(await records.get(meta.recordId))
      if (!key || saved.revision+1!==draft.revision || !sameRecord(saved,meta) ||
          !sameRecord(previous,box)) throw Error('Stale or modified vault')
      await records.put(sealed)
      await vaults.put(next)
      if (!key) throw Error('Locked')
    })
    box = encrypted.parse(sealed)
    meta = next
  },()=>{
    if (!key) return
    key = undefined
    if (!remote) channel.postMessage(meta.id)
    channel.close()
  })
  channel.onmessage = event=>{
    if(event.data===meta.id) { remote=true; onLock() }
  }
  return {
    id:meta.id,repo,
    listen(callback:()=>void) { onLock=callback },
    async backup(password:string) {
      let same = false
      try { await unlockKey(meta,password); same=true }
      catch (error) { if (!(error instanceof DOMException && error.name==='OperationError')) throw error }
      if (same) throw Error('Reused password')
      const snapshot = await repo.load()
      const file = await exportBackup(snapshot,password)
      if (!key || snapshot.revision!==(await vaults.get(meta.id))?.revision) throw Error('Stale vault')
      return file
    },
  }
}
export type Vault = Awaited<ReturnType<typeof createVault>>

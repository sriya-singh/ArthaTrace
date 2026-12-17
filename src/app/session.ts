import type { Saved } from '@/adapters/pdf/mapping'
import { createStore } from 'zustand/vanilla'
import { memoryRepository } from '@/adapters/storage/memory'
import type { Workspace } from '@/application/repository'

type Session = {
  mode: 'demo' | 'private' | 'locked'
  formats: Saved[]
  setFormats: (formats: Saved[]) => void
  accounts: Workspace['accounts']
  rows: Workspace["rows"]
  batches: Workspace["batches"]
  commit: (revision:number,batch:Workspace["batches"][number],rows:Workspace["rows"]) => Promise<boolean>
  undo: (id:string) => Promise<boolean>
  epoch: number
  revision: number
  error?: string
  add: (alias: string) => Promise<boolean>
  reset: () => Promise<void>
  lock: () => void
}

export function createSession(mode: 'demo' | 'private') {
  const accounts: Workspace['accounts'] = mode === 'demo' ? [{id:crypto.randomUUID(),alias:'Asha',currency:'INR'}] : []
  const repo = memoryRepository(accounts)
  return createStore<Session>((set, get) => {
    async function update(operation: () => Promise<void>) {
      try {
        await operation()
        const { accounts, rows, batches, revision } = await repo.load()
        if (get().mode === 'locked') return false
        set({ accounts, rows, batches, revision, epoch:get().epoch + Number(!accounts.length || batches.length !== get().batches.length), error: undefined })
        return true
      } catch (error) {
        if (get().mode !== 'locked') {
          set({ error: error instanceof Error && error.message === 'Duplicate alias'
            ? 'That nickname is already in use.' : 'Could not update this session. Try again.' })
        }
        return false
      }
    }
    return {
      mode, accounts, epoch:0, revision: 0, formats: [], rows:[], batches:[],
      commit: (revision,batch,rows) => update(() => repo.commitBatch(revision,batch,rows)),
      undo: id => update(() => repo.undoBatch(get().revision,id)),
      setFormats(formats) { if (get().mode !== 'locked') set({formats}) },
      add: alias => update(() => repo.addAccount(get().revision, alias)),
      async reset() { if (await update(() => repo.clearAll(get().revision))) set({formats:[]}) },
      lock() {
        repo.lock()
        set({ mode: 'locked', rows:[], batches:[], formats: [], accounts: [], revision: 0, error: undefined })
      },
    }
  })
}

import { EditError, type Action } from '@/domain/ledger/explorer'
import type { Vault } from '@/adapters/storage/vault'
import type { DeviceFormat } from '@/adapters/storage/formats'
import type { Saved } from '@/adapters/pdf/mapping'
import { createStore } from 'zustand/vanilla'
import { memoryRepository } from '@/adapters/storage/memory'
import type { Workspace } from '@/application/repository'
import type { Directory,Command } from '@/domain/merchants'

type Session = Directory & {
  scenarios:NonNullable<Workspace['scenarios']>
  scenario:(revision:number,item:import('@/domain/scenario').Scenario|string)=>Promise<boolean>
  recurring:NonNullable<Workspace['recurring']>
  decideRecurring:(revision:number,action:import('@/domain/recurring').RecurringAction)=>Promise<boolean>
  review:RepositoryReview
  manage:(revision:number,cmd:Command)=>Promise<boolean>
  mode: 'demo' | 'private' | 'locked'
  encrypted:boolean
  history:NonNullable<Workspace["edits"]>
  feedback:Workspace["feedback"]
  candidates:Workspace["candidates"]
  change:(revision:number,action:Action)=>Promise<boolean>
  layouts:DeviceFormat[]
  saveLayouts:(items:DeviceFormat[])=>Promise<boolean>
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

type RepositoryReview=(revision:number,action:import('@/domain/review').ReviewAction)=>Promise<boolean>
export function createSession(mode: 'demo' | 'private',vault?:Vault,initial?:Workspace) {
  const accounts: Workspace['accounts'] = mode === 'demo' ? [{id:crypto.randomUUID(),alias:'Asha',currency:'INR'}] : []
  const repo = vault?.repo ?? memoryRepository(accounts,undefined,undefined,undefined,mode)
  return createStore<Session>((set, get) => {
    async function update(operation: () => Promise<void>) {
      try {
        await operation()
        const { accounts, rows, batches, revision, templates, feedback, candidates, edits,merchants,categories=[],pending=0,recurring=[],scenarios=[] } = await repo.load()
        if (get().mode === 'locked') return false
        set({ accounts, rows, batches, revision, feedback,candidates,merchants,categories,pending,recurring,scenarios,history:edits??[], layouts:templates as DeviceFormat[], epoch:get().epoch + Number((!accounts.length && get().accounts.length>0) || batches.length !== get().batches.length), error: undefined })
        return true
      } catch (error) {
        if (get().mode !== 'locked') {
          set({ error: error instanceof EditError ? error.message : error instanceof Error && error.message === 'Duplicate alias'
            ? 'That nickname is already in use.' : vault ? 'Save failed. Check storage or reopen the vault to load newer changes.' : 'Could not update this session. Try again.' })
        }
        return false
      }
    }
    return {
      merchants:initial?.merchants??[],categories:initial?.categories??[],pending:initial?.pending??0,
      scenarios:initial?.scenarios??[],
      scenario:(revision,item)=>update(()=>repo.scenario(revision,item)),
      recurring:initial?.recurring??[],
      decideRecurring:(revision,action)=>update(()=>repo.decideRecurring(revision,action)),
      manage:(revision,cmd)=>update(()=>repo.manage(revision,cmd)),
      review:(revision,action)=>update(()=>repo.review(revision,action)),
      mode, encrypted:!!vault, accounts:initial?.accounts ?? accounts, epoch:0, revision:initial?.revision ?? 0, formats: [], rows:initial?.rows ?? [], batches:initial?.batches ?? [],
      history:initial?.edits??[],feedback:initial?.feedback??[],candidates:initial?.candidates??[],
      change:(revision,action)=>update(()=>repo.change(revision,action)),
      layouts:(initial?.templates ?? []) as DeviceFormat[],
      saveLayouts:items=>update(()=>repo.replaceTemplates(get().revision,items)),
      commit: (revision,batch,rows) => update(() => repo.commitBatch(revision,batch,rows)),
      undo: id => update(() => repo.undoBatch(get().revision,id)),
      setFormats(formats) { if (get().mode !== 'locked') set({formats}) },
      add: alias => update(() => repo.addAccount(get().revision, alias)),
      async reset() { if (await update(() => repo.clearAll(get().revision))) set({formats:[],epoch:get().epoch+1}) },
      lock() {
        repo.lock()
        set({ mode: 'locked', merchants:[],categories:[],pending:0,recurring:[],scenarios:[],history:[],feedback:[],candidates:[],layouts:[], rows:[], batches:[], formats: [], accounts: [], revision: 0, error: undefined })
      },
    }
  })
}

import type { Saved } from '@/adapters/pdf/mapping'
import { createStore } from 'zustand/vanilla'
import { memoryRepository } from '@/adapters/storage/memory'
import type { Workspace } from '@/application/repository'

type Session = {
  mode: 'demo' | 'private' | 'locked'
  formats: Saved[]
  setFormats: (formats: Saved[]) => void
  accounts: Workspace['accounts']
  revision: number
  error?: string
  add: (alias: string) => Promise<boolean>
  reset: () => Promise<void>
  lock: () => void
}

export function createSession(mode: 'demo' | 'private') {
  const repo = memoryRepository()
  return createStore<Session>((set, get) => {
    async function update(operation: () => Promise<void>) {
      try {
        await operation()
        const { accounts, revision } = await repo.load()
        if (get().mode === 'locked') return false
        set({ accounts, revision, error: undefined })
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
      mode, accounts: [], revision: 0, formats: [],
      setFormats(formats) { if (get().mode !== 'locked') set({formats}) },
      add: alias => update(() => repo.addAccount(get().revision, alias)),
      async reset() { if (await update(() => repo.clearAll(get().revision))) set({formats:[]}) },
      lock() {
        repo.lock()
        set({ mode: 'locked', formats: [], accounts: [], revision: 0, error: undefined })
      },
    }
  })
}

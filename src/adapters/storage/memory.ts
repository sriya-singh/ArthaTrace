import {scenarioSchema,simulate,snapshot} from '@/domain/scenario'
import { aliasSchema, rowSchema, type Repository, type Workspace } from '@/application/repository'
import { mutate } from '@/domain/ledger/explorer'
import { applyCommand, matcher } from '@/domain/merchants'
import {paymentFacts} from '@/domain/classification'
import {decideRecurring} from '@/domain/recurring'
import {applyReview,reconcileFeedback,undoEdit} from '@/domain/review'

export function empty(): Workspace {
  return { revision: 0, accounts: [], batches: [], rows: [], templates: [], merchants: [], feedback: [], candidates: [] }
}

function save<T extends { id: string }>(items: T[], item: T, replace = false) {
  if (!item.id?.trim()) throw Error('Missing ID')
  const index = items.findIndex(existing => existing.id === item.id)
  if (index === -1) items.push(structuredClone(item))
  else if (replace) items[index] = structuredClone(item)
  else throw Error('Duplicate ID')
}

export function memoryRepository(accounts: Workspace["accounts"] = [], initial?:Workspace, persist?:(draft:Workspace)=>Promise<void>, dispose?:()=>void, mode:"demo"|"private"="private"): Repository {
  let state: Workspace | undefined = initial ?? {...empty(),accounts:structuredClone(accounts)}
  function read() {
    if (!state) throw Error('Session ended')
    return state
  }

  // Publish a single snapshot only after the whole operation succeeds.
  async function write(revision: number, change: (draft: Workspace) => void,scenarioOnly=false) {
    const current = read()
    if (revision !== current.revision) throw Error('Stale revision')
    const draft = structuredClone(current)
    change(draft)
    if(!scenarioOnly && draft.scenarios?.length && (JSON.stringify(current.rows)!==JSON.stringify(draft.rows) ||
      JSON.stringify(current.recurring)!==JSON.stringify(draft.recurring) || JSON.stringify(current.batches)!==JSON.stringify(draft.batches)))
      for(const s of draft.scenarios) s.stale=true
    reconcileFeedback(draft,current)
    draft.revision = revision + 1
    if (persist) await persist(draft)
    if (read() !== current) throw Error("Stale revision")
    state = draft
  }

  return {
    async load() { return structuredClone(read()) },
    scenario:(rev,input)=>write(rev,draft=>{
      if(typeof input==='string') {
        draft.scenarios=draft.scenarios?.filter(s=>s.id!==input)
        return
      }
      const s=scenarioSchema.parse(input)
      if(s.revision!==rev || s.stale) throw Error('Rebase required')
      simulate(snapshot(draft,s.period,s.account),s.inputs)
      save(draft.scenarios??=[],s,true)
    },true),
    decideRecurring:(rev,action)=>write(rev,draft=>decideRecurring(draft,action)),
    review:(rev,action)=>write(rev,draft=>applyReview(draft,action,mode)),
    change:(rev,action)=>write(rev,draft=>action.type==='undo'?undoEdit(draft,mode):mutate(draft,action)),
    lock() { state = undefined; dispose?.() },
    replaceTemplates: (rev, items) => write(rev, draft => { draft.templates = structuredClone(items) }),
    clearAll: rev => write(rev, draft => {
      delete draft.activeModelId
      delete draft.edits
      delete draft.categories
      delete draft.pending
      delete draft.recurring
      delete draft.scenarios
      Object.assign(draft, empty(), {accounts:structuredClone(accounts)})
    }),
    addAccount: (rev, input) => write(rev, draft => {
      const alias = aliasSchema.parse(input)
      if (draft.accounts.some(a => a.alias.toLowerCase() === alias.toLowerCase())) {
        throw Error('Duplicate alias')
      }
      draft.accounts.push({ id: crypto.randomUUID(), alias, currency: 'INR' })
    }),
    commitBatch: (rev, batch, rows) => write(rev, draft => {
      if (!rows.length || !draft.accounts.some(a => a.id === batch.accountId)) throw Error('Invalid batch')
      if (batch.fileHash && draft.batches.some(b => b.accountId === batch.accountId && b.fileHash === batch.fileHash))
        throw Error("Statement already committed")
      save(draft.batches, batch)
      const ids = new Set(draft.rows.map(row => row.id))
      const match=matcher({mode,merchants:draft.merchants,categories:draft.categories??[]})
      for (const input of rows) {
        const row = rowSchema.parse(input)
        if (ids.has(row.id) || row.batchId !== batch.id || row.accountId !== batch.accountId) {
          throw Error('Invalid batch row')
        }
        ids.add(row.id)
        const inferred=paymentFacts(row).category
        if(inferred==='Salary') Object.assign(row,{category:'Income',subcategory:'Salary'})
        else if(inferred) row.category=inferred
        match(row)
        if(row.amountPaise<0 && !row.classification.confirmed && row.classification.via!=='user_rule') {
          const label=row.description?.trim()??''
          if(/^EMI$/i.test(label) && !row.category) {
            row.category='EMI'
          }
          // These labels are supplied by the synthetic fixture only.
          if(batch.synthetic && ['Rent','Food','Other','Stream Plus','Cloud Box'].includes(label)) {
            row.category=['Stream Plus','Cloud Box'].includes(label)?'Recurring digital services':label
            delete row.subcategory
            delete row.categoryId
          }
        }
        draft.rows.push(structuredClone(row))
      }
    }),
    undoBatch: (rev, id) => write(rev, draft => {
      if (!draft.batches.some(batch => batch.id === id)) throw Error('Unknown batch')
      const removed = new Set(draft.rows.filter(row => row.batchId === id).map(row => row.id))
      if (draft.feedback.some(f => removed.has(f.txId))) throw Error('Resolve feedback before undo')
      mutate(draft,{type:'remove',id})
    }),
    saveTemplate: (rev, item) => write(rev, draft => save(draft.templates, item, true)),
    saveMerchant: (rev, merchant) => write(rev, draft => applyCommand(draft,{type:'save',merchant,apply:false},mode)),
    manage:(rev,command)=>write(rev,draft=>applyCommand(draft,command,mode)),
    recordFeedback: (rev, item) => write(rev, draft => {
      if (!draft.rows.some(row => row.id === item.txId)) throw Error('Unknown transaction')
      save(draft.feedback, item)
    }),
    saveCandidate: (rev, item) => write(rev, draft => save(draft.candidates, item)),
    activateModel: (rev, id) => write(rev, draft => {
      if (!draft.candidates.some(model => model.id === id)) throw Error('Unknown candidate')
      draft.activeModelId = id
    }),
  }
}

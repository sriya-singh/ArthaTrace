import { z } from 'zod'
import type { Merchant,Category,Command } from '@/domain/merchants'

export const aliasSchema = z.string().trim().min(1).max(40)
export type Account = { id: string; alias: string; currency: 'INR'; cash?:boolean }
export const allocation = z.object({category:z.string().trim().min(1).max(80),paise:z.int().positive()})
export const rowSchema = z.object({
  id: z.string().min(1),
  accountId: z.string().min(1),
  batchId: z.string().min(1),
  postedOn: z.iso.date(),
  amountPaise: z.int(),
  originalPaise:z.int().optional(),
  corrections:z.array(z.object({before:z.int(),after:z.int(),reason:z.string().trim().min(1),at:z.iso.datetime()})).optional(),
  category:z.string().trim().min(1).max(80).optional(),
  merchant:z.string().trim().max(120).optional(),
  merchantId:z.string().optional(),
  categoryId:z.string().optional(),
  subcategory:z.string().optional(),
  split:z.array(allocation).optional(),
  link:z.object({type:z.enum(['transfer','settlement','refund']),id:z.string().min(1)}).optional(),
  balancePaise: z.int().optional(),
  description: z.string().min(1).optional(),
  reference: z.string().optional(),
  valueDate: z.iso.date().optional(),
  currency: z.literal('INR'),
  fingerprint: z.string().min(1),
  source: z.object({ format: z.enum(['pdf','manual','csv']), row: z.int().positive(), page:z.int().positive().optional() }).passthrough(),
  classification: z.object({
    via: z.enum(['manual','user_rule','dictionary','fuzzy','local_ml','unknown']),
    confirmed: z.boolean(),
  }).passthrough(),
  reviewReasons: z.array(z.string()),
  reviewSkipped:z.boolean().optional(),
}).passthrough()

type RecordData = { id: string; [field: string]: unknown }
export type Batch = RecordData & { accountId: string }
export type Feedback = RecordData & { txId: string }
export type Workspace = {
  scenarios?:import('@/domain/scenario').Scenario[]
  recurring?:import('@/domain/recurring').RecurringDecision[]
  edits?:z.infer<typeof rowSchema>[][]
  revision: number
  accounts: Account[]
  batches: Batch[]
  rows: z.infer<typeof rowSchema>[]
  templates: RecordData[]
  merchants: Merchant[]
  categories?:Category[]
  pending?:number
  feedback: Feedback[]
  candidates: RecordData[]
  activeModelId?: string
}

export interface Repository {
  scenario(revision:number,item:import('@/domain/scenario').Scenario|string):Promise<void>
  decideRecurring(revision:number,action:import('@/domain/recurring').RecurringAction):Promise<void>
  review(revision:number,action:import('@/domain/review').ReviewAction):Promise<void>
  change(revision:number,action:import('@/domain/ledger/explorer').Action):Promise<void>
  load(): Promise<Workspace>
  addAccount(revision: number, alias: string): Promise<void>
  commitBatch(revision: number, batch: Batch, rows: Workspace['rows']): Promise<void>
  undoBatch(revision: number, id: string): Promise<void>
  replaceTemplates(revision:number, items:Workspace["templates"]):Promise<void>
  saveTemplate(revision: number, template: RecordData): Promise<void>
  saveMerchant(revision: number, merchant: Merchant): Promise<void>
  manage(revision:number,command:Command):Promise<void>
  recordFeedback(revision: number, feedback: Feedback): Promise<void>
  saveCandidate(revision: number, candidate: RecordData): Promise<void>
  activateModel(revision: number, id: string): Promise<void>
  clearAll(revision: number): Promise<void>
  lock(): void
}

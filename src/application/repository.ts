import { z } from 'zod'

export const aliasSchema = z.string().trim().min(1).max(40)
export type Account = { id: string; alias: string; currency: 'INR' }
export const rowSchema = z.object({
  id: z.string().min(1),
  accountId: z.string().min(1),
  batchId: z.string().min(1),
  postedOn: z.iso.date(),
  amountPaise: z.int(),
  balancePaise: z.int().optional(),
  description: z.string().min(1).optional(),
  reference: z.string().optional(),
  valueDate: z.iso.date().optional(),
  currency: z.literal('INR'),
  kind: z.enum(['income','expense','transfer','refund','investment','unresolved']),
  fingerprint: z.string().min(1),
  source: z.object({ format: z.enum(['pdf','manual','csv']), row: z.int().positive(), page:z.int().positive().optional() }).passthrough(),
  classification: z.object({
    via: z.enum(['manual','user_rule','dictionary','fuzzy','local_ml','unknown']),
    confirmed: z.boolean(),
  }).passthrough(),
  reviewReasons: z.array(z.string()),
}).passthrough()

type RecordData = { id: string; [field: string]: unknown }
export type Batch = RecordData & { accountId: string }
export type Feedback = RecordData & { txId: string }
export type Workspace = {
  revision: number
  accounts: Account[]
  batches: Batch[]
  rows: z.infer<typeof rowSchema>[]
  templates: RecordData[]
  merchants: RecordData[]
  feedback: Feedback[]
  candidates: RecordData[]
  activeModelId?: string
}

export interface Repository {
  load(): Promise<Workspace>
  addAccount(revision: number, alias: string): Promise<void>
  commitBatch(revision: number, batch: Batch, rows: Workspace['rows']): Promise<void>
  undoBatch(revision: number, id: string): Promise<void>
  saveTemplate(revision: number, template: RecordData): Promise<void>
  saveMerchant(revision: number, merchant: RecordData): Promise<void>
  recordFeedback(revision: number, feedback: Feedback): Promise<void>
  saveCandidate(revision: number, candidate: RecordData): Promise<void>
  activateModel(revision: number, id: string): Promise<void>
  clearAll(revision: number): Promise<void>
  lock(): void
}

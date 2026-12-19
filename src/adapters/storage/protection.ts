import {expense} from '@/domain/categories'
import {scenarioSchema} from '@/domain/scenario'
import { z } from 'zod'
import { aliasSchema, rowSchema, type Workspace } from '@/application/repository'
import { formatSchema } from './formats'
import { canPair } from '@/domain/ledger/explorer'
import { categorySchema,matcher,merchantSchema } from '@/domain/merchants'
import {decisionSchema} from '@/domain/recurring'

const id = z.uuid()
const revision = z.int().nonnegative()
const item = z.object({id:z.string().min(1)}).passthrough()
const storedRow=rowSchema.transform(row=>{
  // Migrate older vault rows and undo history without retaining the retired field.
  const legacy=row.kind
  delete row.kind
  if(!row.category && !row.split && !row.link) {
    if(legacy==='income') {
      row.category='Income'
      if(/\b(salary|payroll|wages)\b/i.test(row.description??'')) row.subcategory='Salary'
    }
    if(legacy==='expense') row.category='Uncategorized'
    if(legacy==='investment') row.category='Investment'
  }
  return row
})
const schema = z.strictObject({
  revision,
  accounts:z.array(z.strictObject({id,alias:aliasSchema,currency:z.literal('INR'),cash:z.boolean().optional()})),
  edits:z.array(z.array(storedRow)).optional(),
  scenarios:z.array(scenarioSchema).optional(),
  recurring:z.array(decisionSchema).optional(),
  rows:z.array(storedRow),
  batches:z.array(item.extend({accountId:id,start:z.iso.date(),end:z.iso.date(),count:z.int().positive(),
    fileHash:z.string().min(1),status:z.enum(['Verified','Partial','Unavailable','Mismatch']),partial:z.boolean()})),
  templates:z.array(formatSchema), merchants:z.array(merchantSchema), candidates:z.array(item),
  categories:z.array(categorySchema).optional(),pending:z.int().nonnegative().optional(),
  feedback:z.array(item.extend({txId:z.string()})), activeModelId:z.string().optional(),
})

function check(ok:unknown):asserts ok {
  if (!ok) throw Error('Invalid protected workspace')
}

function validate(input:unknown):Workspace {
  const w = schema.parse(input)
  if(input && typeof input==='object' && 'rows' in input && Array.isArray(input.rows) && input.rows.some(r=>'kind' in r))
    for(const scenario of w.scenarios??[]) scenario.stale=true
  matcher({merchants:w.merchants,categories:w.categories??[]})
  for (const list of [w.accounts,w.batches,w.rows,w.templates,w.merchants,w.candidates,w.feedback])
    check(new Set(list.map(i=>i.id)).size===list.length)
  const accounts = new Set(w.accounts.map(a=>a.id))
  const batches = new Map(w.batches.map(b=>[b.id,b]))
  const counts = new Map<string,number>()
  for (const row of w.rows) {
    check(batches.get(row.batchId)?.accountId===row.accountId)
    counts.set(row.batchId,(counts.get(row.batchId) ?? 0)+1)
  }
  for (const b of w.batches) check(accounts.has(b.accountId) && counts.get(b.id)===b.count)
  const rows = new Map(w.rows.map(r=>[r.id,r]))
  for (const row of w.rows) {
    if(row.split) check(expense(row) && !row.category && row.split.length>=2 &&
      row.split.reduce((n,a)=>n+BigInt(a.paise),0n)===-BigInt(row.amountPaise))
    if(!row.link) continue
    const other=rows.get(row.link.id)
    check(other && other!==row)
    if(row.link.type==='refund') check(row.amountPaise>0 && expense(other) && other.postedOn<=row.postedOn)
    else check(other.link?.id===row.id && other.link.type===row.link.type && canPair(row,other))
  }
  for(const edit of w.edits??[]) check(edit.length && edit.every(r=>rows.get(r.id)?.batchId===r.batchId))
  check(w.feedback.every(f=>rows.has(f.txId)))
  check(w.recurring?.every(d=>d.txIds.every(id=>rows.has(id)))??true)
  check(!w.activeModelId || w.candidates.some(c=>c.id===w.activeModelId))
  return w
}

const encoder = new TextEncoder()
const json = (data:unknown)=>encoder.encode(JSON.stringify(data))
const random = (n:number)=>crypto.getRandomValues(new Uint8Array(n))
function base64(data:ArrayBuffer|Uint8Array) {
  const bytes = new Uint8Array(data)
  const parts:string[] = []
  for(let i=0;i<bytes.length;i+=16384) parts.push(String.fromCharCode(...bytes.subarray(i,i+16384)))
  return btoa(parts.join(''))
}
function decode(value:string) {
  const bytes = Uint8Array.from(atob(value),c=>c.charCodeAt(0))
  check(base64(bytes)===value)
  return bytes
}
export const backupLimit = 48*1024*1024
const kdf = {version:z.literal(1), iterations:z.literal(600000),salt:z.string().length(24)}
const payload = {iv:z.string().length(16),ciphertext:z.string().min(24).max(backupLimit)}
export const metadata = z.strictObject({...kdf,id,recordId:id,revision,wrapIV:z.string().length(16),wrappedKey:z.string().length(64)})
export const encrypted = z.strictObject({id,vaultId:id,version:z.literal(1),...payload})
const backup = z.strictObject({...kdf,type:z.literal('ArthaTrace backup'),id,...payload})
export type Meta = z.infer<typeof metadata>
export type RecordBox = z.infer<typeof encrypted>

async function derive(password:string,params:{salt:string,iterations:number}) {
  const salt = decode(params.salt)
  check(password.length>=12 && password.length<=256 && salt.length===16 && params.iterations===600000)
  const source = await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:params.iterations,salt},
    source,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
function gcm(iv:string,aad:unknown) {
  const bytes = decode(iv)
  check(bytes.length===12)
  return {name:'AES-GCM',iv:bytes,additionalData:json(aad)}
}
const aad = (m:Meta,type:string)=>[type,m.version,m.id,m.recordId,m.salt,m.iterations]
async function dataKey(bytes:Uint8Array<ArrayBuffer>) {
  try { return await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt']) }
  finally { bytes.fill(0) }
}
export async function createKeys(password:string) {
  const meta:Meta = {id:crypto.randomUUID(),recordId:crypto.randomUUID(),revision:0,version:1,
    salt:base64(random(16)),iterations:600000,wrapIV:base64(random(12)),wrappedKey:''}
  const wrapping = await derive(password,meta)
  const raw = random(32)
  meta.wrappedKey = base64(await crypto.subtle.encrypt(gcm(meta.wrapIV,aad(meta,'key')),wrapping,raw))
  return {meta,key:await dataKey(raw)}
}
export async function unlockKey(meta:Meta,password:string) {
  const wrapping = await derive(password,meta)
  return dataKey(new Uint8Array(await crypto.subtle.decrypt(gcm(meta.wrapIV,aad(meta,'key')),wrapping,decode(meta.wrappedKey))))
}
async function seal(key:CryptoKey,context:unknown,w:Workspace) {
  const iv = base64(random(12))
  const bytes = json(validate(w))
  check(bytes.length<=32*1024*1024)
  return {iv,ciphertext:base64(await crypto.subtle.encrypt(gcm(iv,context),key,bytes))}
}
async function open(key:CryptoKey,context:unknown,box:{iv:string,ciphertext:string}) {
  const raw = await crypto.subtle.decrypt(gcm(box.iv,context),key,decode(box.ciphertext))
  check(raw.byteLength<=32*1024*1024)
  return validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw)))
}
export async function pack(meta:Meta,key:CryptoKey,w:Workspace):Promise<RecordBox> {
  check(w.revision===meta.revision)
  return {id:meta.recordId,vaultId:meta.id,version:1,...await seal(key,[...aad(meta,'workspace'),meta.revision],w)}
}
export async function unpack(meta:Meta,key:CryptoKey,box:RecordBox) {
  check(box.id===meta.recordId && box.vaultId===meta.id)
  const w = await open(key,[...aad(meta,'workspace'),meta.revision],box)
  check(w.revision===meta.revision)
  return w
}
const backupContext = (b:Pick<z.infer<typeof backup>,'type'|'version'|'id'|'iterations'|'salt'>)=>
  [b.type,b.version,b.id,b.iterations,b.salt]
export async function exportBackup(w:Workspace,password:string) {
  const header = {version:1,type:'ArthaTrace backup',salt:base64(random(16)),iterations:600000,id:crypto.randomUUID()} as const
  return JSON.stringify({...header,...await seal(await derive(password,header),backupContext(header),w)})
}
export async function restoreBackup(text:string,password:string) {
  check(text.length<=backupLimit)
  const b = backup.parse(JSON.parse(text))
  return open(await derive(password,b),backupContext(b),b)
}

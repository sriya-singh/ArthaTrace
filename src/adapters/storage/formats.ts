import Dexie from 'dexie'
import { z } from 'zod'
import { formats, matches, names, validate, type Pages, type Saved } from '@/adapters/pdf/mapping'
import type { Field } from '@/adapters/pdf/rows'

// Closed schema: no PDF text, binary payloads, file metadata or transaction records.
const fraction = z.number().min(0).max(1)
export const formatSchema = z.strictObject({
  id:z.uuid(), version:z.int().positive(),
  name:z.string().min(1).max(48).regex(/^[\p{L}\p{M} _-]+$/u),
  pageBreak:z.enum(['auto','previous','next','separate']).default('auto'),
  alignment:z.enum(['auto','first','middle','last']).default('auto'), compact:z.boolean().default(false),
  signature:z.string().regex(/^[a-f0-9]{64}$/),
  positions:z.array(fraction).min(1).max(128),
  cuts:z.array(fraction).max(127),
  fields:z.array(z.enum(Object.keys(names) as [Field,...Field[]])).max(128),
  date:z.enum(formats), reverse:z.boolean(), wrap:z.boolean(), skip:z.int().min(0).max(2), invert:z.boolean(),
}).refine(r => r.fields.length === r.cuts.length+1 && !validate({...r,headers:[]}))
export type DeviceFormat = z.infer<typeof formatSchema>
const db = new Dexie('ArthaTraceFormats')
db.version(1).stores({formats:'id'})
const table = db.table<DeviceFormat,string>('formats')

async function digest(headers: string[]) {
  const data = new TextEncoder().encode(JSON.stringify(headers))
  const bytes = await crypto.subtle.digest('SHA-256',data)
  return Array.from(new Uint8Array(bytes),b => b.toString(16).padStart(2,'0')).join('')
}

export async function settingsOnly(s: Saved): Promise<DeviceFormat> {
  const {id,version,name,positions,cuts,fields,date,reverse,wrap,skip,invert} = s
  return formatSchema.parse({id,version,name,positions,cuts,fields,date,reverse,wrap,skip,invert,
    alignment:s.alignment,compact:s.compact,pageBreak:s.pageBreak,
    signature:await digest(s.headers)})
}

export async function listFormats() {
  // Do not create an empty database just for visiting a private session.
  if (!await Dexie.exists(db.name)) return []
  return formatSchema.array().parse(await table.toArray())
}

export async function updateDevice(id:string, previous:number, next?:DeviceFormat) {
  await db.transaction('rw',table,async () => {
    const current = await table.get(id)
    if ((current?.version ?? 0) !== previous) throw Error('Stale format')
    if (!next) return table.delete(id)
    const safe = formatSchema.parse(next)
    if (safe.id !== id || safe.version <= previous) throw Error('Invalid version')
    if ((await table.toArray()).some(s => s.id !== id && s.name.toLowerCase() === safe.name.toLowerCase()))
      throw Error('Duplicate format')
    await table.put(safe)
  })
}

// Recover heading labels from the current preview only, never from disk.
export async function compatibleFormats(records: DeviceFormat[], pages: Pages): Promise<Saved[]> {
  if (!records.length) return []
  const found = new Map<string,Saved>()
  for (const line of pages[0]) {
    if (!records.some(r => r.positions.length === line.length)) continue
    const headers = line.map(t => t.text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim())
    if (headers.some(h => /\d/.test(h))) continue
    const signature = await digest(headers)
    for (const r of records) {
      if (r.signature === signature && matches({...r,headers},line)) found.set(r.id,{...r,headers})
    }
    if (found.size === records.length) break
  }
  return [...found.values()]
}

import type { Pages } from '@/adapters/pdf/mapping'
import type { Row } from '@/adapters/pdf/rows'
import { parsePaise } from '@/domain/money/parse'
import { identity, reference, type Movement } from '@/domain/ledger/reconcile'
import type { Workspace } from '@/application/repository'

export function published(pages:Pages,reverse:boolean) {
  const values = {opening:'',closing:'',credits:'',debits:''}
  const found = {opening:[] as string[],closing:[] as string[],credits:[] as string[],debits:[] as string[]}
  for (const lines of pages) for (const line of lines) {
    const text = line.map(t=>t.text).join(' ')
    const match = /^(opening|closing|total credits?|total debits?)(?: balance)?\s*:?\s*(₹?[-+\d,.]+(?:\s*(?:dr|cr))?)$/i.exec(text)
    if (!match) continue
    const label = match[1].toLowerCase()
    const field = label.startsWith('total c') ? 'credits' : label.startsWith('total d') ? 'debits' :
      label === 'opening' ? 'opening' : 'closing'
    found[field].push(match[2])
  }
  values.opening = found.opening.at(reverse ? -1 : 0) ?? ''
  values.closing = found.closing.at(reverse ? 0 : -1) ?? ''
  if (found.credits.length === 1) values.credits = found.credits[0]
  if (found.debits.length === 1) values.debits = found.debits[0]
  return values
}

export function movement(row:Row): Movement {
  return {
    postedOn:row.date, description:row.description.trim(), valueDate:row.valueDate || undefined,
    amountPaise:parsePaise(row.net!), balancePaise:row.balance ? parsePaise(row.balance) : undefined,
    reference:row.reference, source:{format:'pdf',page:row.page,row:row.line},
  }
}

async function hash(value:string) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes),n => n.toString(16).padStart(2,'0')).join('')
}

export async function transactions(rows:Movement[], accountId:string,batchId:string) {
  const result:Workspace['rows'] = []
  for (let i=0;i<rows.length;i+=128) {
    const group = await Promise.all(rows.slice(i,i+128).map(async row => {
      const ref = reference(row)
      return {
        ...row, accountId,batchId,id:crypto.randomUUID(),currency:'INR' as const,
        fingerprint:await hash(identity(row)), reference:ref, referenceHash:ref ? await hash(ref) : undefined,
        kind:'unresolved' as const, classification:{via:'unknown' as const,confirmed:false},
        reviewReasons:['Confirm transaction type'],
      }
    }))
    result.push(...group)
  }
  return result
}

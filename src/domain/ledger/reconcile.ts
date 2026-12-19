import { parsePaise } from '@/domain/money/parse'

export type Movement = {
  postedOn: string
  amountPaise: number
  balancePaise?: number
  description: string
  reference?: string
  valueDate?: string
  source: {format:'pdf';page:number;row:number}
}
export type Totals = {opening?:number;closing?:number;debits?:number;credits?:number}
export type Difference = {label:string; expected:number; reported:number; delta:number; index?:number}

export function add(a:number,b:number) {
  const sum = a+b
  if (![a,b,sum].every(Number.isSafeInteger)) throw Error('Amount exceeds safe range')
  return sum
}

export function money(n:number) {
  return (n<0 ? '−' : '')+'₹'+Math.floor(Math.abs(n)/100).toLocaleString('en-IN')+'.'+String(Math.abs(n)%100).padStart(2,'0')
}

export function reconcile(rows: Pick<Movement,'amountPaise'|'balancePaise'|'postedOn'>[], totals:Totals) {
  let credits = 0, debits = 0, running = totals.opening
  const differences: Difference[] = []
  const compare = (label:string,expected:number,reported?:number,index?:number) => {
    if (reported !== undefined && reported !== expected)
      differences.push({label,expected,reported,index,delta:add(reported,-expected)})
  }
  let missing = 0
  for (const [i,row] of rows.entries()) {
    if (i && row.postedOn < rows[i-1].postedOn) throw Error('Check statement order')
    if (!row.amountPaise) throw Error('Zero movement')
    if (row.amountPaise > 0) credits = add(credits,row.amountPaise)
    else debits = add(debits,-row.amountPaise)
    if (running !== undefined) {
      running = add(running,row.amountPaise)
      compare('Running balance',running,row.balancePaise,i)
    }
    // Restart from observed checkpoints so a bad balance cannot mask the next mismatch.
    if (row.balancePaise !== undefined) running = row.balancePaise
    else missing++
  }
  const net = add(credits,-debits)
  if (totals.opening !== undefined) compare('Closing balance',add(totals.opening,net),totals.closing)
  if (running !== undefined && running !== totals.closing && totals.closing !== undefined &&
      !differences.some(d => d.label === 'Closing balance' && d.expected === running))
    compare('Last running balance',running,totals.closing,rows.length-1)
  compare('Total credits',credits,totals.credits)
  compare('Total debits',debits,totals.debits)
  const status = differences.length ? 'Mismatch' :
    !rows.length || missing || totals.opening === undefined || totals.closing === undefined ? 'Unavailable' : 'Verified'
  return {credits,debits,net,differences,status,missing}
}

export function parseTotals(values:Record<keyof Totals,string>): Totals {
  const result: Totals = {}
  for (const key of Object.keys(values) as (keyof Totals)[]) {
    if (!values[key].trim()) continue
    const value = parsePaise(values[key])
    if ((key === 'credits' || key === 'debits') && value < 0) throw Error('Use positive statement totals')
    result[key] = value
  }
  return result
}

export function identity(row:Movement) {
  return JSON.stringify([row.postedOn,row.amountPaise,row.description.normalize('NFKC').trim().toUpperCase().replace(/\s+/g,' ')])
}

export function reference(row:Movement) {
  const text = row.reference?.trim().toUpperCase()
  return text && !/^(?:0+|[-—]+|NA|N\/A|NONE)$/.test(text) ? text : undefined
}

export type Match = {reason:string; existing?:string}
export function overlaps(incoming:Movement[], existing:(Movement & {id:string})[]) {
  const refs = new Map<string,typeof existing>()
  const prints = new Map<string,typeof existing>()
  for (const row of existing) {
    const ref = reference(row)
    const key = identity(row)
    if (!prints.has(key)) prints.set(key,[])
    prints.get(key)!.push(row)
    if (ref) {
      if (!refs.has(ref)) refs.set(ref,[])
      refs.get(ref)!.push(row)
    }
  }
  const seen = new Map<string,Movement>()
  const used = new Set<string>()
  return incoming.map((row): Match | undefined => {
    const ref = reference(row)
    const prior = ref && seen.get(ref)
    if (ref) seen.set(ref,row)
    const byRef = ref && refs.get(ref)
    const key = identity(row)
    const candidates = byRef || prints.get(key)
    const match = candidates?.find(r => !used.has(r.id) && (!ref || !reference(r) || ref === reference(r)))
    if (match) {
      used.add(match.id)
      const conflict = key !== identity(match) || (row.balancePaise !== undefined && match.balancePaise !== undefined && row.balancePaise !== match.balancePaise)
      return {reason: conflict ? 'Conflicting transaction details' : byRef ? 'Matching reference' : 'Same date, amount and description', existing:match.id}
    }
    if (prior || byRef) return {reason:'Repeated reference'}
    return undefined
  })
}

// Gaps between statement periods are not evidence of a bad transaction.
// Compare running balances only within connected coverage intervals.
export function checkLedger(rows:Pick<Movement,'amountPaise'|'balancePaise'|'postedOn'>[], periods:{start:string;end:string}[]) {
  const intervals:{start:string;end:string}[] = []
  for (const p of [...periods].sort((a,b)=>a.start.localeCompare(b.start))) {
    const last = intervals.at(-1)
    if (last && Date.parse(p.start) <= Date.parse(last.end)+86400000) {
      if (p.end > last.end) last.end = p.end
    } else intervals.push({...p})
  }
  const differences:Difference[] = []
  let cursor = 0, missing = 0
  for (const interval of intervals) {
    const from = cursor
    while (cursor < rows.length && rows[cursor].postedOn <= interval.end) cursor++
    const check = reconcile(rows.slice(from,cursor),{})
    missing += check.missing
    for (const diff of check.differences) differences.push({...diff,index:from+diff.index!})
  }
  if (cursor !== rows.length) throw Error('Ledger outside coverage')
  return {differences,missing,gaps:Math.max(0,intervals.length-1)}
}

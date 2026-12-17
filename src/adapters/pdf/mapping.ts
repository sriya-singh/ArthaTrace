import { format, isValid, parse } from 'date-fns'
import { parsePaise } from '@/domain/money/parse'
import { datePattern, labels, PreviewError, readLines, type Field, type Fixes, type Row, type Token } from './rows'

export type Pages = Token[][][]
export type Layout = {
  headers: string[]
  positions: number[]
  cuts: number[]
  fields: Field[]
  date: string
  reverse: boolean
  wrap: boolean
  skip: number
  invert: boolean
}
export type Saved = Layout & { id: string; name: string; version: number }
export const formats = ['yyyy-MM-dd','dd/MM/yyyy','MM/dd/yyyy','dd-MM-yyyy','MM-dd-yyyy','dd.MM.yyyy','dd-MMM-yyyy','dd/MM/yy','dd-MM-yy','yyyy/MM/dd','dd.MM.yy','dd-MMM-yy','d/M/yyyy','d-M-yyyy']
export const names: Record<Field,string> = {
  ignore:'Ignore', date:'Posting date', description:'Description', amount:'Amount', debit:'Debit',
  credit:'Credit', direction:'Direction', balance:'Balance', valueDate:'Value date', reference:'Reference',
}

const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
function guess(text: string): Field {
  const key = clean(text).replace(/\b(inr|rs|amt)\b/g,'').trim()
  for (const [field, options] of Object.entries(labels)) {
    if (options.includes(key)) return field as Field
  }
  if (/^(dr cr|cr dr|type|direction)$/.test(key)) return 'direction'
  if (key === 'value date') return 'valueDate'
  if (/^(chq no|cheque no|ref no|transaction reference|reference)$/.test(key)) return 'reference'
  return 'ignore'
}

export function suggest(page: Token[][]) {
  const first = page.findIndex(line => line.some(t => datePattern.test(t.text)))
  const candidates = page.slice(0, first > 0 ? first : 60)
  const score = (line: Token[]) => line.reduce((n,t) => n + (guess(t.text) === 'ignore' ? 1 : 10),0)
  return candidates.reduce((best,line) => score(line) >= score(best) ? line : best)
}

export function layoutFor(line: Token[], page: Token[][]): Layout {
  const sample = page.flat().find(t => datePattern.test(t.text))?.text ?? ''
  return {
    headers: line.map(t => clean(t.text)), positions: line.map(t => t.x),
    cuts: line.slice(1).map((t,i) => Math.round((line[i].x + line[i].width + t.x)*500)/1000),
    fields: line.map(t => guess(t.text)), wrap:true, skip:0, reverse:false, invert:false,
    date: /^\d{4}-/.test(sample) ? 'yyyy-MM-dd' : '',
  }
}

export function matches(layout: Layout, line: Token[]) {
  return layout.headers.length === line.length && line.every((t,i) =>
    clean(t.text) === layout.headers[i] && Math.abs(t.x-layout.positions[i] - (line[0].x-layout.positions[0])) < .02 && Math.abs(line[0].x-layout.positions[0]) < .06)
}

export function validate(layout: Layout) {
  const fields = layout.fields.filter(f => f !== 'ignore')
  if (new Set(fields).size !== fields.length) return 'Assign each field only once.'
  if (!fields.includes('date') || !fields.includes('description')) return 'Map posting date and description.'
  const has = (f: Field) => layout.fields.includes(f)
  if (has('amount') ? has('debit') || has('credit') : !has('debit') || !has('credit') || has('direction'))
    return 'Use debit and credit together, or amount with optional direction.'
  if (layout.cuts.some((x,i) => !(x > (layout.cuts[i-1] ?? 0) && x < 1)))
    return 'Column boundaries must increase from 0 to 100%.'
  return ''
}

function iso(text: string, pattern: string) {
  const d = parse(text,pattern,new Date(2000,0,1))
  if (!isValid(d) || format(d,pattern).toLowerCase() !== text.toLowerCase()) throw Error('Check date format')
  return format(d,'yyyy-MM-dd')
}

function signed(row: Row, layout: Layout) {
  const amount = (value:string) => value && value !== '-' ? parsePaise(value) : 0
  if (!row.amount) {
    const debit = amount(row.debit), credit = amount(row.credit)
    if (debit < 0 || credit < 0 || !!debit === !!credit) throw Error('Check debit and credit')
    return credit - debit
  }
  if (layout.fields.includes('direction')) {
    const direction = clean(row.direction ?? '')
    if (!/^(dr|cr|d|c|debit|credit)$/.test(direction) || /[+-]|dr|cr/i.test(row.amount))
      throw Error('Check direction')
    return amount(row.amount) * (direction.startsWith('d') ? -1 : 1)
  }
  return amount(row.amount) * (layout.invert ? -1 : 1)
}

export function preview(pages: Pages, layout: Layout, limit: number, fixes: Fixes = {}) {
  const rows: Row[] = []
  const issues: string[] = []
  const metadata: string[] = []
  const review: Row[] = []
  const problem = validate(layout)
  if (problem) return {metadata, review, rows, issues:[problem], error:''}
  try {
    for (const [index, lines] of pages.entries()) {
      const head = lines.find(line => matches(layout,line))
      const shift = head ? head[0].x - layout.positions[0] : 0
      const columns = layout.fields.map((role,i) => ({role,right:(layout.cuts[i] ?? Infinity)+shift}))
      rows.push(...readLines(lines,index+1,limit-rows.length,{
        columns, fixes, metadata, isHeader: line => matches(layout,line), wrap:layout.wrap, skip:layout.skip,
      }))
    }
  } catch (e) {
    return {metadata, review, rows:[] as Row[], issues, error:e instanceof PreviewError ? e.message : 'Review the header and column boundaries.'}
  }
  if (layout.reverse) rows.reverse()
  if (!layout.date) issues.push('Choose a date format to normalize dates.')
  let prior: number | undefined
  let last = ''
  for (const row of rows) {
    const raw = {...row}
    const flag = (message:string) => {
      if (review.at(-1) === raw) {
        raw.issue += " · " + message
        issues[issues.length-1] += " · " + message
        return
      }
      raw.issue = message
      review.push(raw)
      issues.push("Page "+row.page+" · line "+row.line+" — "+message)
    }
    if (row.issue) {
      flag(row.issue)
      prior = undefined
      continue
    }
    try {
      if (layout.date) {
        row.date = iso(row.date,layout.date)
        if (row.valueDate) row.valueDate = iso(row.valueDate,layout.date)
        if (row.date < last) flag('Check row order')
        last = row.date
      }
      const movement = signed(row,layout)
      row.net = (BigInt(movement) < 0n ? '-' : '') + Math.floor(Math.abs(movement)/100) + '.' + String(Math.abs(movement)%100).padStart(2,'0')
      const balance = row.balance ? parsePaise(row.balance) : undefined
      if (prior !== undefined && balance !== undefined && BigInt(prior)+BigInt(movement) !== BigInt(balance))
        flag('Running balance mismatch')
      prior = balance
    } catch (e) {
      flag(e instanceof Error ? e.message : 'Check row')
      prior = undefined
    }
  }
  const flagged = new Set(review.map(row => row.page+':'+row.line))
  return {metadata, review, rows:rows.filter(row => !flagged.has(row.page+':'+row.line)), issues, error:''}
}

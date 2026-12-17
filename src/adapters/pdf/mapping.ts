import { format, isValid, parse } from 'date-fns'
import { parsePaise } from '@/domain/money/parse'
import { datePattern, labels, joinPageBreak, PreviewError, readLines, type Alignment, type BreakRule, type Field, type Fixes, type Row, type Token } from './rows'

export type Pages = Token[][][]
export type Layout = {
  headers: string[]
  positions: number[]
  cuts: number[]
  fields: Field[]
  date: string
  reverse: boolean
  wrap: boolean
  alignment?: Alignment
  compact?: boolean
  pageBreak?: BreakRule
  skip: number
  invert: boolean
}
export type Saved = Layout & { device?: boolean; id: string; name: string; version: number }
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

function branchWrap(line: Token[], next?: Token[]) {
  const last = line.at(-1)
  return !!last && clean(last.text) === "init" && next?.length === 1 &&
    clean(next[0].text) === "br" && Math.abs(next[0].x-last.x) < .05
}

export function layoutFor(line: Token[], page: Token[][]): Layout {
  const sample = page.flat().find(t => datePattern.test(t.text))?.text ?? ''
  return {
    headers: line.map(t => clean(t.text)), positions: line.map(t => t.x),
    cuts: line.slice(1).map((t,i) => Math.round((line[i].x + line[i].width + t.x)*500)/1000),
    fields: line.map(t => guess(t.text)), wrap:true, skip:branchWrap(line,page[page.indexOf(line)+1]) ? 1 : 0, reverse:false, invert:false,
    date: /^\d{4}-/.test(sample) ? 'yyyy-MM-dd' : '',
  }
}

export function matches(layout: Layout, line: Token[]) {

  if (!line.length) return false
  const shift = line[0].x-layout.positions[0]
  if (Math.abs(shift) >= .06) return false
  // A PDF may emit a heading as one text item on one page and several on another.
  let cursor = 0
  for (const [i,label] of layout.headers.entries()) {
    const first = line[cursor++]
    if (!first || Math.abs(first.x-layout.positions[i]-shift) >= .025) return false
    let text = clean(first.text)
    while (text !== label && label.startsWith(text+" ") && cursor < line.length) {
      text += " "+clean(line[cursor++].text)
    }
    if (i === layout.headers.length-1 && /^(init|init br)$/.test(label)) {
      if (text === "init" && cursor < line.length && clean(line[cursor].text) === "br") cursor++
      if (/^(init|init br)$/.test(text)) continue
    }
    if (text !== label) return false
  }
  return cursor === line.length
}

// A continuation page can begin with an incomplete or wrapped record.
function conflictingHeader(line: Token[], layout: Layout) {
  if (line.some(t => datePattern.test(t.text))) return false
  const known = new Set(line.map(t => clean(t.text)).filter(label =>
    label && (layout.headers.includes(label) || guess(label) !== "ignore")))
  return known.size >= 2 && !matches(layout,line)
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
    if (/CR$/i.test(row.debit) || /DR$/i.test(row.credit)) throw Error("Conflicting debit or credit suffix")
    const debit = /DR$/i.test(row.debit) ? -amount(row.debit) : amount(row.debit)
    const credit = amount(row.credit)
    if (debit < 0 || credit < 0 || !!debit === !!credit) throw Error('Check debit and credit')
    return credit - debit
  }
  if (layout.fields.includes('direction')) {
    const direction = clean(row.direction ?? '')
    if (!/^(dr|cr|d|c|debit|credit)$/.test(direction) || /[+-]|dr|cr/i.test(row.amount))
      throw Error('Check direction')
    return amount(row.amount) * (direction.startsWith('d') ? -1 : 1)
  }
  if (layout.invert && /DR$|CR$/i.test(row.amount)) throw Error('Conflicting amount convention')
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
      if (index > 0 && lines.some(line => conflictingHeader(line,layout))) {
        throw new PreviewError("Page " + (index+1) + " — Different table headings detected. Check the layout.")
      }
      const shift = head ? head[0].x - layout.positions[0] : 0
      const columns = layout.fields.map((role,i) => ({role,right:(layout.cuts[i] ?? Infinity)+shift}))
      const batch = readLines(lines,index+1,limit-rows.length,{
        columns, fixes, metadata, isHeader: line => matches(layout,line), wrap:layout.wrap, alignment:layout.alignment, compact:layout.compact,
        carry: index > 0 && !head,
        skip: (line,next) => {
          if (branchWrap(line,next)) return 1
          if (layout.skip === 1 && /^(init|init br)$/.test(layout.headers.at(-1) ?? "")) return 0
          return layout.skip
        },
      })
      if (layout.wrap && index > 0) joinPageBreak(rows,batch,layout.alignment,layout.compact,layout.pageBreak)
      rows.push(...batch)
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
      if (!movement) throw Error("Zero movement")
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
  return {original: rows, metadata, review, rows:rows.filter(row => !flagged.has(row.page+':'+row.line)), issues, error:''}
}

import { parsePaise } from '@/domain/money/parse'

export class PreviewError extends Error {}

export type Token = {
  page: number; text: string; transform: number[]
  x: number; y: number; width: number; height: number
}

const roles = ['date', 'description', 'debit', 'credit', 'amount', 'balance'] as const
type Role = typeof roles[number]
export type Field = Role | 'ignore' | 'direction' | 'valueDate' | 'reference'
export type Cells = Record<Role, string> & Partial<Record<Field, string>>
export type Columns = {role: Field; right: number}[]
export type Fix = {kind: "edit"; cells: Cells} | {kind: "merge" | "metadata"}
export type Fixes = Record<string, Fix>
export type Row = Cells & { line: number; issue?: string; fragment?: boolean; canMerge?: boolean; net?: string; page: number; tokens: Token[] }

export const labels: Record<Role, string[]> = {
  date: ['date','tran date','transaction date','txn date','posting date'],
  description: ['description','narration','particulars','transaction details'],
  debit: ['debit','withdrawal','debit amount'],
  credit: ['credit','deposit','credit amount'],
  amount: ['amount','transaction amount'],
  balance: ['balance','running balance','closing balance'],
}

function header(line: Token[]) {
  const columns = line.map(token => roles.find(role => labels[role].includes(
    token.text.trim().toLowerCase().replace(/\s+/g, ' '))))
  if (columns.includes(undefined) || new Set(columns).size !== columns.length ||
      !columns.includes('date') || !columns.includes('description')) return
  const split = columns.includes('debit') && columns.includes('credit')
  if (columns.includes('amount') ? columns.includes('debit') || columns.includes('credit') : !split) return
  return line.map((token,i) => ({
    role: columns[i]!,
    right: i === line.length - 1 ? Infinity : (token.x + token.width + line[i+1].x) / 2,
  }))
}

export function linesOf(tokens: Token[]) {
  const heights = tokens.map(t => t.height).sort((a,b) => a-b)
  const tolerance = heights[Math.floor(heights.length / 2)] / 3
  const lines: Token[][] = []
  for (const token of tokens.sort((a,b) => a.y-b.y)) {
    const last = lines.at(-1)
    if (last && token.y - last[0].y <= tolerance) last.push(token)
    else lines.push([token])
  }
  return lines.map(line => line.sort((a,b) => a.x-b.x))
}

export const datePattern = /^(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.](?:\d{1,2}|[A-Za-z]{3})[-/.]\d{2,4})$/

function validMoney(value: string) {
  try { parsePaise(value); return true } catch { return false }
}

export function reconstruct(tokens: Token[], page: number, remaining: number) {
  return readLines(linesOf(tokens), page, remaining)
}

export type Alignment = 'auto' | 'first' | 'middle' | 'last'
type Mapping = {
  columns: Columns
  isHeader: (line: Token[]) => boolean
  wrap: boolean
  alignment?: Alignment
  compact?: boolean
  carry: boolean
  skip: (line: Token[], next?:Token[]) => number
  fixes?: Fixes
  metadata?: string[]
}

function descriptionOnly(line: Token[]) {
  const text = line.map(t => t.text).join(' ').trim()
  return !datePattern.test(text) && !validMoney(text) &&
    !line.some(t => datePattern.test(t.text) || (validMoney(t.text) && /[.,₹]|DR|CR/i.test(t.text))) &&
    !/^(?:page\s*\d|opening balance|closing balance|total\b|end of statement)/i.test(text)
}

// Keep original page/line indices for corrections. Group only uninterrupted
// runs inside the description column between dated transaction anchors.
function wrapsFor(lines: Token[][], page: number, config: Mapping) {
  const attached = new Map<number,number[]>()
  const consumed = new Set<number>()
  const alignment = config.alignment ?? 'auto'
  let inside = config.carry
  let skip = 0
  const kinds = lines.map((line,i) => {
    if (skip > 0) { skip--; return 'stop' }
    if (config.isHeader(line)) {
      inside = true
      skip = config.skip(line,lines[i+1])
      return 'stop'
    }
    if (!inside || config.fixes?.[page+':'+(i+1)]?.kind === 'metadata') return 'stop'
    const fields = line.map(t => config.columns.find(c => t.x+t.width/2 < c.right)?.role)
    if (fields.includes('date') && fields.some(f => f === 'debit' || f === 'credit' || f === 'amount') &&
        line.some(t => datePattern.test(t.text))) return 'anchor'
    if (config.fixes?.[page+':'+(i+1)]) return 'stop'
    return fields.every(f => f === 'description') && descriptionOnly(line) ? 'text' : 'stop'
  })
  const gap = (i:number) => {
    const a = lines[i-1][0], b = lines[i][0]
    return (b.y-a.y) / Math.max(a.height,b.height)
  }
  for (let i=0; i<lines.length;) {
    if (kinds[i] !== 'text') { i++; continue }
    const start = i++
    while (kinds[i] === 'text' && gap(i) <= 2.8) i++
    const before = kinds[start-1] === 'anchor' && gap(start) <= 2.8
    const after = kinds[i] === 'anchor' && gap(i) <= 2.8
    // A leading fragment on a continuation page may belong to the previous page.
    if (!before && (page > 1 || !after || alignment === 'first')) continue
    if (!after && (!before || alignment === 'last')) continue
    let split = before ? i : start
    if (before && after) {
      if (alignment === 'last') split = start
      if (alignment === 'middle') split = Math.ceil((i+start)/2)
      if (alignment === 'auto') {
        // Prefer the largest line break. Equal spacing follows top-aligned dates.
        for (let k=start; k<i; k++) if (gap(k) > gap(split)+.25) split = k
      }
    }
    for (let k=start; k<i; k++) {
      const target = k < split ? start-1 : i
      const group = attached.get(target) ?? []
      group.push(k)
      attached.set(target,group)
      consumed.add(k)
    }
  }
  return {attached,consumed}
}

export function readLines(lines: Token[][], page: number, remaining: number, mapping?: Mapping) {
  const groups = mapping?.wrap ? wrapsFor(lines,page,mapping) : undefined
  const rows: Row[] = []
  let columns: Columns | undefined = mapping?.carry ? mapping.columns : undefined
  let skip = 0
  let previous: Row | undefined
  let finished = false
  const fail = (why: string): never => { throw new PreviewError('Page ' + page + ' — ' + why) }
  for (const [index,line] of lines.entries()) {
    if (groups?.consumed.has(index)) continue
    const key = page + ":" + (index+1)
    const fix = mapping?.fixes?.[key]
    const transaction = line.some(t => datePattern.test(t.text)) && line.some(t => validMoney(t.text))
    if (skip > 0) {
      if (transaction) fail("Header height would hide a transaction.")
      skip--
      continue
    }
    const text = line.map(t => t.text).join(' ')
    if (mapping?.carry && !rows.length && /^page\s*(?:no\.?\s*)?\d+(?:\s*(?:of|\/)\s*\d+)?$/i.test(text)) {
      mapping.metadata?.push(key)
      continue
    }
    const next = mapping ? (mapping.isHeader(line) ? mapping.columns : undefined) : header(line)
    if (next) {
      if (transaction) fail("Choose a header, not a transaction.")
      columns = next
      skip = mapping?.skip(line,lines[index+1]) ?? 0
      previous = undefined
      finished = false
      continue
    }
    if (!columns) {
      if (transaction) {
        fail(page === 1 ? 'Select the header above the first transaction.' : 'Header or column positions differ from page 1. Check this page in the source view.')
      }
      continue
    }
    if (line[0].y > .8 && /^(?:page\s+\d+(?:\s+(?:of|\/)\s+\d+)?|closing(?: balance)?\s+[-₹\d,. ]+)$/i.test(text)) {
      finished = true
      continue
    }
    if (/^total\s+(debits?|credits?)\s*:?\s*₹?[\d,.]+$/i.test(text)) {
      mapping?.metadata?.push(key)
      previous = undefined
      continue
    }
    if (fix?.kind === "metadata" || /^(opening|closing)( balance)?\s+₹?[-+,\d.]+(\s*(cr|dr))?$/i.test(text)) {
      mapping?.metadata?.push(key)
      previous = undefined
      continue
    }
    let issue = finished ? "Unexpected line after footer" : ""
    const cells: Cells = {date:'',description:'',debit:'',credit:'',amount:'',balance:''}
    const ends: Partial<Record<Field, number>> = {}
    for (const token of line) {
      const { role } = columns.find(c => token.x + token.width / 2 < c.right)!
      if (role === 'ignore') continue
      cells[role] ??= ''
      const end = ends[role]
      if (role !== 'description' && end !== undefined && token.x - end > .02) {
        issue = 'Separated values in one column. Check the column layout.'
      }
      ends[role] = token.x + token.width
      cells[role] += (role === 'description' && cells[role] ? ' ' : '') + token.text
    }
    // PDF.js can insert a space at a glyph break inside one amount token.
    for (const role of ['debit','credit','amount','balance'] as const) {
      cells[role] = cells[role].replace(/(\d)\s*([.,])\s*(?=\d)/g, '$1$2')
    }
    const extra = groups?.attached.get(index) ?? []
    const sources = [...extra,index].sort((a,b) => a-b)
    if (extra.length) {
      cells.description = sources.map(i => i === index ? cells.description :
        lines[i].map(t => t.text).join(' ')).filter(Boolean).join(mapping?.compact ? '' : ' ')
    }
    if (fix?.kind === 'edit') {
      Object.assign(cells,fix.cells)
      issue = ''
    }
    for (const field of ['debit','credit'] as const) {
      if (/^[-–—]+$/.test(cells[field])) cells[field] = ''
    }
    const {date, description, debit, credit, amount, balance} = cells
    const last = previous?.tokens.at(-1)
    const canMerge = !!(description && !date && !debit && !credit && !amount && !balance &&
      !cells.direction && !cells.valueDate && !cells.reference && previous && !previous.issue &&
      descriptionOnly(line))
    if (canMerge && previous && last && !issue && (fix?.kind === 'merge' ||
        (!mapping && line[0].y - last.y <= 2.1 * last.height))) {
      previous.description += ' ' + description
      previous.tokens.push(...line)
      continue
    }
    if (!date && description && !debit && !credit && !amount && !balance) issue ||= 'Ambiguous continuation'
    if (!datePattern.test(date)) issue ||= date ? 'Invalid posting date' : 'Missing posting date'
    if (!description) issue ||= 'Missing description'
    if (!(amount || debit || credit)) issue ||= 'Missing amount'
    for (const field of ['debit','credit','amount','balance'] as const) {
      if (cells[field] && !validMoney(cells[field])) issue ||= 'Invalid ' + field
    }
    if (issue && !mapping) fail('Unrecognized transaction line. ' + issue)
    if (rows.length >= remaining) throw new PreviewError('Row limit exceeded. Choose a shorter statement.')
    const fragment = issue === 'Ambiguous continuation' && !fix && descriptionOnly(line) &&
      line.every(t => columns?.find(c => t.x + t.width/2 < c.right)?.role === 'description')
    previous = { ...cells, fragment, tokens: sources.flatMap(i => lines[i]), page, line:index+1, issue, canMerge }
    rows.push(previous)
  }
  if (!rows.length) fail('No transaction rows under this header. Check the mapping or select a text PDF.')
  return rows
}

// Operate in source order, before date reversal. Never carry a date or money
// field over the break. Keep each token's original page for source evidence.
export type BreakRule = 'auto' | 'previous' | 'next' | 'separate'
export function joinPageBreak(previous: Row[], next: Row[], alignment: Alignment = 'auto', compact = false, rule: BreakRule = 'auto') {
  if (rule === 'separate') return
  const separator = compact ? '' : ' '
  const adjacent = (a: Row,b: Row) => {
    const end = a.tokens.at(-1)!
    const start = b.tokens[0]
    return b.line === a.line+1 && start.y-end.y <= 2.8*Math.max(end.height,start.height)
  }
  const anchor = (r?:Row) => r && (!r.issue || r.issue === 'Missing description') &&
    datePattern.test(r.date) && !!(r.debit || r.credit || r.amount)
  const last = previous.at(-1)
  const first = next[0]
  if (!last || !first || first.page !== (last.tokens.at(-1)?.page ?? last.page)+1) return
  const nearBreak = last.tokens.at(-1)!.y >= .70 && first.tokens[0].y <= .30
  if (rule === 'auto' && alignment === 'last' && last.fragment && (anchor(first) || first.fragment)) {
    let start = previous.length-1
    while (previous[start-1]?.fragment && adjacent(previous[start-1],previous[start])) start--
    let end = 0
    while (next[end]?.fragment && next[end+1] && adjacent(next[end],next[end+1])) end++
    const target = next[end]
    if (!anchor(target)) return
    const parts = [...previous.splice(start),...next.splice(0,end)]
    target.description = [...parts.map(r => r.description),target.description].filter(Boolean).join(separator)
    target.tokens = [...parts.flatMap(r => r.tokens),...target.tokens]
    target.issue = undefined
    return
  }
  if (!first.fragment) return
  let end = 1
  // PDF line heights vary at a page boundary. Collect every contiguous
  // description-only line before deciding which dated payment owns the run.
  while (next[end]?.fragment && next[end].line === next[end-1].line+1) end++
  const following = next[end]
  const closeToNext = following && anchor(following) && adjacent(next[end-1],following)
  // Same-page spacing is stronger evidence than proximity to the page edge.
  // A break can contain both a trailing name and the start of a new one.
  const forward = rule === 'next' || (rule === 'auto' && alignment !== 'first' && closeToNext)
  if (forward && anchor(following)) {
    let start = 0
    if (rule === 'auto') {
      start = end-1
      while (start > 0 && adjacent(next[start-1],next[start])) start--
    }
    const parts = next.splice(start,end-start)
    following.description = [...parts.map(r => r.description),following.description].filter(Boolean).join(separator)
    following.tokens = [...parts.flatMap(r => r.tokens),...following.tokens]
    following.issue = undefined
    if (!start || !nearBreak || !anchor(last) || alignment === 'last') return
    const tail = next.splice(0,start)
    last.description = [last.description,...tail.map(r => r.description)].filter(Boolean).join(separator)
    last.tokens.push(...tail.flatMap(r => r.tokens))
    last.issue = undefined
    return
  }
  if (rule === 'auto' && alignment === 'last') return
  if (forward || !anchor(last)) return
  if (rule === 'auto') {
    // A long bottom margin is common on statements with preprinted footers.
    const leadingRun = end > 1 && first.tokens[0].y <= .30 && anchor(following) && !closeToNext
    if (alignment !== 'first' && !nearBreak && !leadingRun) return
    if (alignment === 'middle' && closeToNext) return
  }
  const parts = next.splice(0,end)
  last.description = [last.description,...parts.map(r => r.description)].filter(Boolean).join(separator)
  last.tokens.push(...parts.flatMap(r => r.tokens))
  last.issue = undefined
}

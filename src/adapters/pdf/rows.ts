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
export type Row = Cells & { line: number; issue?: string; canMerge?: boolean; net?: string; page: number; tokens: Token[] }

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

export function readLines(lines: Token[][], page: number, remaining: number,
  mapping?: { columns: Columns; isHeader: (line: Token[]) => boolean; wrap: boolean; carry: boolean; skip: (line: Token[], next?:Token[]) => number; fixes?: Fixes; metadata?: string[] }) {
  const rows: Row[] = []
  let columns: Columns | undefined = mapping?.carry ? mapping.columns : undefined
  let skip = 0
  let previous: Row | undefined
  let finished = false
  const fail = (why: string): never => { throw new PreviewError('Page ' + page + ' — ' + why) }
  for (const [index,line] of lines.entries()) {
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
      !line.some(t => datePattern.test(t.text) || validMoney(t.text)))
    if (canMerge && previous && last && !issue && (fix?.kind === 'merge' ||
        (!fix && mapping?.wrap !== false && line[0].y - last.y <= 2.1 * last.height))) {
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
    previous = { ...cells, tokens: [...line], page, line:index+1, issue, canMerge }
    rows.push(previous)
  }
  if (!rows.length) fail('No transaction rows under this header. Check the mapping or select a text PDF.')
  return rows
}

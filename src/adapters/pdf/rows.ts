import { parsePaise } from '@/domain/money/parse'

export class PreviewError extends Error {}

export type Token = {
  page: number; text: string; transform: number[]
  x: number; y: number; width: number; height: number
}

const roles = ['date', 'description', 'debit', 'credit', 'amount', 'balance'] as const
type Role = typeof roles[number]
type Cells = Record<Role, string>
export type Row = Cells & { page: number; tokens: Token[] }

const labels: Record<Role, string[]> = {
  date: ['date','transaction date','txn date','posting date'],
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

function linesOf(tokens: Token[]) {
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

const datePattern = /^(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.](?:\d{1,2}|[A-Za-z]{3})[-/.]\d{2,4})$/

function validMoney(value: string) {
  try { parsePaise(value); return true } catch { return false }
}

export function reconstruct(tokens: Token[], page: number, remaining: number) {
  const rows: Row[] = []
  let columns: ReturnType<typeof header>
  let previous: Row | undefined
  let finished = false
  const fail = (why: string): never => { throw new PreviewError('Page ' + page + ' — ' + why) }
  for (const line of linesOf(tokens)) {
    const text = line.map(t => t.text).join(' ')
    const next = header(line)
    if (next) {
      columns = next
      previous = undefined
      finished = false
      continue
    }
    if (!columns) {
      if (line.some(t => datePattern.test(t.text)) && line.some(t => validMoney(t.text))) {
        fail('Transaction before a recognized header. Check the layout.')
      }
      continue
    }
    if (line[0].y > .8 && /^(?:page\s+\d+(?:\s+(?:of|\/)\s+\d+)?|closing(?: balance)?\s+[-₹\d,. ]+)$/i.test(text)) {
      finished = true
      continue
    }
    if (finished) fail('Unexpected text after the footer. Check the page.')
    const cells: Cells = {date:'',description:'',debit:'',credit:'',amount:'',balance:''}
    const ends: Partial<Record<Role, number>> = {}
    for (const token of line) {
      const { role } = columns.find(c => token.x + token.width / 2 < c.right)!
      const end = ends[role]
      if (role !== 'description' && end !== undefined && token.x - end > .02) {
        fail('Separated values in one column. Check the column layout.')
      }
      ends[role] = token.x + token.width
      cells[role] += (role === 'description' && cells[role] ? ' ' : '') + token.text
    }
    // PDF.js can insert a space at a glyph break inside one amount token.
    for (const role of ['debit','credit','amount','balance'] as const) {
      cells[role] = cells[role].replace(/(\d)\s*([.,])\s*(?=\d)/g, '$1$2')
    }
    const {date, description, debit, credit, amount, balance} = cells
    if (description && !date && !debit && !credit && !amount && !balance) {
      const last = previous?.tokens.at(-1)
      if (!previous || !last || line[0].y - last.y > 2.1 * last.height ||
          line.some(t => datePattern.test(t.text) || validMoney(t.text))) {
        throw new PreviewError('Page ' + page + ' — Ambiguous continuation. Check the page break or layout.')
      }
      previous.description += ' ' + description
      previous.tokens.push(...line)
      continue
    }
    if (!datePattern.test(date) || !description || !(amount || debit || credit) ||
        [amount, debit, credit, balance].some(value => value && !validMoney(value))) {
      fail('Unrecognized transaction line. Check the date, amount and column spacing.')
    }
    if (rows.length >= remaining) throw new PreviewError('Row limit exceeded. Choose a shorter statement.')
    previous = { ...cells, tokens: line, page }
    rows.push(previous)
  }
  if (!rows.length) fail('No selectable transaction rows. Choose a text PDF with a supported header on every page.')
  return rows
}

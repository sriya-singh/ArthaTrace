import { useMemo, useState } from 'react'
import { parsePaise } from '@/domain/money/parse'
import type { Row } from '@/adapters/pdf/rows'

const empty = {query:'',direction:'',page:'',min:'',max:'',from:'',to:''}

function filterRows(rows: Row[], filter: typeof empty) {
  const query = filter.query.trim().toLowerCase().replace(/\s+/g,' ')
  try {
    const min = filter.min.trim() ? parsePaise(filter.min) : 0
    const max = filter.max.trim() ? parsePaise(filter.max) : Number.MAX_SAFE_INTEGER
    if (min < 0 || max < min) return {matches:[],error:'Use a nonnegative minimum and a maximum at least as large.'}
    if (filter.from && filter.to && filter.from > filter.to) return {matches:[],error:'Start date must precede or equal the end date.'}
    const matches = rows.filter(row => {
      if (query && ![row.description,row.reference].some(v => v?.toLowerCase().replace(/\s+/g,' ').includes(query))) return false
      if (filter.page && !row.tokens.some(t => t.page === Number(filter.page))) return false
      if ((filter.from && row.date < filter.from) || (filter.to && row.date > filter.to)) return false
      if (!filter.direction && !filter.min && !filter.max) return true
      const value = parsePaise(row.net!)
      if (filter.direction === 'debit' && value >= 0) return false
      if (filter.direction === 'credit' && value <= 0) return false
      return Math.abs(value) >= min && Math.abs(value) <= max
    })
    return {matches,error:''}
  } catch {
    return {matches:[],error:'Enter INR amounts with at most two decimal places.'}
  }
}

export function Results({ rows, pageCount }: { rows: Row[]; pageCount:number }) {
  const [start, setStart] = useState(0)
  const [filter,setFilter] = useState(empty)
  const {matches,error} = useMemo(() => filterRows(rows,filter),[rows,filter])
  const datesReady = rows.every(row => /^\d{4}-\d{2}-\d{2}$/.test(row.date))
  function update(patch: Partial<typeof empty>) {
    setFilter({...filter,...patch})
    setStart(0)
  }
  const size = 10
  const end = Math.min(matches.length, start + size)
  const fields = rows.some(r => r.amount)
    ? (rows.some(r => r.credit || r.debit) ? ['amount','debit','credit'] : ['amount'])
    : ['debit','credit']
  const columns = (['page','date','description',...fields,'net','balance', ...(rows.some(r => r.valueDate) ? ['valueDate'] : []), ...(rows.some(r => r.reference) ? ['reference'] : [])] as (keyof Omit<Row,'tokens'>)[])
  return <>
    <h2>{rows.length} {rows.length === 1 ? 'row' : 'rows'} across {pageCount} {pageCount === 1 ? 'page' : 'pages'}</h2>
    <div className="options filters" role="search" aria-label="Filter statement preview">
      <label>Search particulars<input type="search" autoComplete="off" placeholder="Name or reference" value={filter.query} onChange={e => update({query:e.target.value})}/></label>
      <label>Direction<select aria-label="Direction" value={filter.direction} onChange={e => update({direction:e.target.value})}>
        <option value="">All transactions</option><option value="debit">Debit</option><option value="credit">Credit</option>
      </select></label>
      <label>PDF page<select aria-label="PDF page" value={filter.page} onChange={e => update({page:e.target.value})}>
        <option value="">All pages</option>
        {Array.from({length:pageCount},(_,i) => <option key={i} value={i+1}>Page {i+1}</option>)}
      </select></label>
      <label>Minimum ₹<input inputMode="decimal" autoComplete="off" value={filter.min} onChange={e => update({min:e.target.value})}/></label>
      <label>Maximum ₹<input inputMode="decimal" autoComplete="off" value={filter.max} onChange={e => update({max:e.target.value})}/></label>
      <label>From date<input type="date" disabled={!datesReady} value={filter.from} onChange={e => update({from:e.target.value})}/></label>
      <label>To date<input type="date" disabled={!datesReady} value={filter.to} onChange={e => update({to:e.target.value})}/></label>
      <button onClick={() => update(empty)}>Clear filters</button>
    </div>
    {!datesReady && <p>Choose a date format to enable date filtering.</p>}
    {error ? <p role="alert">{error}</p> : !matches.length ? <p role="status">No matching transactions.</p> :
      <p role="status">Showing {start + 1}–{end} of {matches.length} matches · Net in INR · Preview only</p>}
    <div className="table-wrap" role="region" aria-label="Extracted transactions" tabIndex={0}>
      <table aria-label="Statement preview">
        <thead><tr>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{matches.slice(start,end).map((row,i) => <tr key={i}>
          {columns.map(c => <td key={c}>{c === 'page' ? [...new Set(row.tokens.map(t => t.page))].join(', ') : row[c] || '—'}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <div className="pager">
      <button disabled={!start} onClick={() => setStart(start-size)}>Previous</button>
      <button disabled={end === matches.length} onClick={() => setStart(end)}>Next</button>
    </div>
  </>
}

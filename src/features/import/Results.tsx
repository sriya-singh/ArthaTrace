import { useState } from 'react'
import type { Row } from '@/adapters/pdf/rows'
export function Results({ rows, pageCount }: { rows: Row[]; pageCount:number }) {
  const [start, setStart] = useState(0)
  const size = 10
  const end = Math.min(rows.length, start + size)
  const fields = rows.some(r => r.amount)
    ? (rows.some(r => r.credit || r.debit) ? ['amount','debit','credit'] : ['amount'])
    : ['debit','credit']
  const columns = (['page','date','description',...fields,'net','balance', ...(rows.some(r => r.valueDate) ? ['valueDate'] : []), ...(rows.some(r => r.reference) ? ['reference'] : [])] as (keyof Omit<Row,'tokens'>)[])
  return <>
    <h2>{rows.length} {rows.length === 1 ? 'row' : 'rows'} across {pageCount} {pageCount === 1 ? 'page' : 'pages'}</h2>
    <p role="status">Showing {start + 1}–{end} · Net in INR · Preview only</p>
    <div className="table-wrap" role="region" aria-label="Extracted transactions" tabIndex={0}>
      <table aria-label="Statement preview">
        <thead><tr>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{rows.slice(start,end).map((row,i) => <tr key={i}>
          {columns.map(c => <td key={c}>{row[c] || '—'}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <div className="pager">
      <button disabled={!start} onClick={() => setStart(start-size)}>Previous</button>
      <button disabled={end === rows.length} onClick={() => setStart(end)}>Next</button>
    </div>
  </>
}

import { useState } from 'react'
import { names, type Layout, type Pages } from '@/adapters/pdf/mapping'
import type { Cells, Fix, Fixes, Row } from '@/adapters/pdf/rows'

type Props = {
  pages: Pages
  layout: Layout
  rows: Row[]
  fixes: Fixes
  metadata: string[]
  apply: (key:string, fix?:Fix) => void
}

function Editor({row,layout,apply}: Pick<Props,'layout'|'apply'> & {row: Row}) {
  const key = row.page+':'+row.line
  return <article className="row-review">
    <h3>Page {row.page} · line {row.line} — {row.issue}</h3>
    <p>Original PDF text</p>
    <blockquote>{row.tokens.map(t => t.text).join(' ')}</blockquote>
    <form autoComplete="off" onSubmit={event => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      const cells: Cells = {date:'',description:'',amount:'',balance:'',debit:'',credit:''}
      for (const field of layout.fields) {
        if (field !== 'ignore') cells[field] = String(data.get(field) ?? '').trim()
      }
      apply(key,{kind:'edit',cells})
    }}>
      <div className="options">
        {layout.fields.map(field => field === 'ignore' ? null :
          <label key={field}>{names[field]} {field === 'date' ? layout.date : ''}
            <input name={field} defaultValue={row[field] ?? ''}/>
          </label>)}
      </div>
      <div className="review-actions">
        <button className="action">Apply correction</button>
        {row.canMerge && <button type="button" onClick={() => apply(key,{kind:'merge'})}>Merge with previous description</button>}
        <button type="button" onClick={() => {
          if (window.confirm('Exclude this line as metadata? Only do this for non-transaction text. You can undo it in this preview.')) apply(key,{kind:'metadata'})
        }}>Mark as metadata</button>
      </div>
    </form>
  </article>
}

export function Review({pages,layout,rows,fixes,metadata,apply}: Props) {
  const [index,setIndex] = useState(0)
  const current = Math.min(index,rows.length-1)
  const row = rows[current]
  const actions = Object.entries(fixes)
  return <>
    {row && <section aria-label="Review transactions">
      <label htmlFor="review-line">Review line</label>
        <select id="review-line" value={current} onChange={e => setIndex(Number(e.target.value))}>
          {rows.map((r,i) => <option key={i} value={i}>Page {r.page} · line {r.line} — {r.issue}</option>)}
        </select>
      <Editor key={row.page+':'+row.line+':'+JSON.stringify(fixes[row.page+':'+row.line])}
        row={row} layout={layout} apply={apply}/>
    </section>}
    {actions.length > 0 && <details open>
      <summary>Statement corrections ({actions.length})</summary>
      {actions.map(([key,fix]) => {
        const [page,line] = key.split(':').map(Number)
        return <div key={key}>Page {page} · line {line} · {fix.kind} — {pages[page-1][line-1].map(t => t.text).join(' ')}
          <button onClick={() => apply(key)}>Undo correction</button>
        </div>
      })}
    </details>}
    {metadata.length > 0 && <details><summary>Metadata ({metadata.length})</summary>
      {metadata.map(key => {
        const [page,line] = key.split(':').map(Number)
        return <p key={key}>Page {page} · line {line} — {pages[page-1][line-1].map(t => t.text).join(' ')}</p>
      })}
    </details>}
  </>
}

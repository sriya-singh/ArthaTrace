import { useLayoutEffect, useRef, useState } from 'react'
import { extract, limits, prepareWorker } from '@/adapters/pdf/extract'
import { PreviewError, type Row } from '@/adapters/pdf/rows'

function Results({ rows }: { rows: Row[] }) {
  const [start, setStart] = useState(0)
  const size = 10
  const end = Math.min(rows.length, start + size)
  const fields = rows.some(r => r.amount)
    ? (rows.some(r => r.credit || r.debit) ? ['amount','debit','credit'] : ['amount'])
    : ['debit','credit']
  const columns = (['page','date','description',...fields,'balance'] as (keyof Omit<Row,'tokens'>)[])
  return <>
    <h2>{rows.length} {rows.length === 1 ? 'row' : 'rows'} across {rows.at(-1)?.page} {rows.at(-1)?.page === 1 ? 'page' : 'pages'}</h2>
    <p role="status">Showing {start + 1}–{end} · Source order · Unverified INR values</p>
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

export function Preview({ layout, revision }: { layout?: string; revision: number }) {
  const worker = useRef<ReturnType<typeof prepareWorker> | null>(null)
  const active = useRef<AbortController | null>(null)
  const [ready, setReady] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [rows, setRows] = useState<Row[]>([])

  useLayoutEffect(() => {
    const instance = prepareWorker()
    worker.current = instance
    instance.promise.then(() => {
      if (!instance.destroyed) setReady(true)
    }).catch(() => setError('PDF reader unavailable. Reload to retry.'))
    return () => {
      active.current?.abort()
      instance.destroy()
    }
  }, [])

  function clear() {
    active.current?.abort()
    active.current = null
    setRows([])
    setProgress('')
    setError('')
  }

  async function read(file?: File) {
    if (!worker.current || !ready || active.current) return
    clear()
    const job = new AbortController()
    active.current = job
    const signal = job.signal
    setProgress('Opening PDF…')
    try {
      if (!file && layout) {
        const response = await fetch('/demo/' + layout + '.pdf', { signal })
        if (!response.ok) throw new PreviewError('Sample unavailable. Reload to retry.')
        file = new File([await response.blob()], 'sample.pdf')
      }
      signal.throwIfAborted()
      if (!file) return
      const result = await extract(file, worker.current, signal, text => {
        if (!signal.aborted) setProgress(text)
      })
      if (!signal.aborted) setRows(result)
    } catch (issue) {
      if (!signal.aborted) setError(issue instanceof PreviewError ? issue.message : 'Could not open this file. Try again.')
    } finally {
      if (active.current === job) {
        active.current = null
        setProgress('')
      }
    }
  }

  return <section className="preview" aria-label="PDF preview" data-revision={revision}>
    <small>{layout ? 'Synthetic statement' : 'Private session'} · PDF preview</small>
    <h2>{layout ? 'Read the sample statement' : 'Preview a local statement'}</h2>
    <p>One password-free INR text PDF · {limits.mib} MiB · {limits.pages} pages · {limits.rows.toLocaleString('en-IN')} rows maximum. No upload or ledger changes.</p>
    {!ready && !error && <p role="status">Preparing PDF reader…</p>}
    {progress ? <>
      <p role="status">{progress}</p>
      <button onClick={clear}>Cancel extraction</button>
    </> : layout ? <button className="action" disabled={!ready} onClick={() => void read()}>Preview sample PDF</button> :
      <input type="file" aria-label="Choose PDF" disabled={!ready} accept=".pdf,application/pdf" onChange={event => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) void read(file)
      }}/>}
    {error && <p role="alert">{error}</p>}
    {rows.length > 0 && <>
      <Results rows={rows}/>
      <button onClick={clear}>Discard preview</button>
    </>}
  </section>
}

import { Mapping } from './Mapping'
import type { Pages } from '@/adapters/pdf/mapping'
import type { createSession } from '@/app/session'
import { useLayoutEffect, useRef, useState } from 'react'
import { extract, limits, prepareWorker } from '@/adapters/pdf/extract'
import { PreviewError } from '@/adapters/pdf/rows'

export function Preview({ layout, revision, store }: { store: ReturnType<typeof createSession>; layout?: string; revision: number }) {
  const worker = useRef<ReturnType<typeof prepareWorker> | null>(null)
  const active = useRef<AbortController | null>(null)
  const [ready, setReady] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [pages, setPages] = useState<Pages>([])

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
    setPages([])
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
      if (!signal.aborted) setPages(result)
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
    {pages.length > 0 && <>
      <Mapping pages={pages} store={store}/>
      <button onClick={clear}>Discard preview</button>
    </>}
  </section>
}

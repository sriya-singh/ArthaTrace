import { MerchantAccess } from '../merchants/Manager'
import { Ledger } from './Ledger'
import { compatibleFormats, listFormats, updateDevice, type DeviceFormat } from '@/adapters/storage/formats'
import { Mapping } from './Mapping'
import type { Pages } from '@/adapters/pdf/mapping'
import type { createSession } from '@/app/session'
import { useLayoutEffect, useRef, useState } from 'react'
import { extract, limits, prepareWorker } from '@/adapters/pdf/extract'
import { PreviewError } from '@/adapters/pdf/rows'

export function Preview({ layout, revision, store }: { store: ReturnType<typeof createSession>; layout?: string; revision: number }) {
  const worker = useRef<ReturnType<typeof prepareWorker> | null>(null)
  const active = useRef<AbortController | null>(null)
  const [devices,setDevices] = useState<DeviceFormat[]>([])
  const [storageError,setStorageError] = useState(false)
  const [ready, setReady] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [fileHash,setFileHash] = useState('')
  const [pages, setPages] = useState<Pages>([])

  useLayoutEffect(() => {
    const unsubscribe = store.subscribe((next,previous)=>{
      if (next.epoch!==previous.epoch) clear()
    })
    const instance = prepareWorker()
    worker.current = instance
    const load = (store.getState().encrypted ? Promise.resolve(store.getState().layouts) : listFormats()).then(setDevices).catch(() => setStorageError(true))
    Promise.all([instance.promise,load]).then(() => {
      if (!instance.destroyed) setReady(true)
    }).catch(() => setError('PDF reader unavailable. Reload to retry.'))
    return () => {
      active.current?.abort()
      unsubscribe()
      instance.destroy()
    }
  }, [store])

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
      const {pages:result,fileHash:hash} = await extract(file, worker.current, signal, text => {
        if (!signal.aborted) setProgress(text)
      })
      if (signal.aborted) return
      const compatible = await compatibleFormats(devices,result)
      if (signal.aborted) return
      const session = store.getState()
      session.setFormats([...session.formats.filter(s => !s.device),...compatible.map(s => ({...s,device:true}))])
      setFileHash(hash)
      setPages(result)
      requestAnimationFrame(()=>document.querySelector(".import-bar")?.scrollIntoView({block:"start"}))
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
    <small>{layout ? 'Synthetic statement' : 'Choose PDF → Preview → Review import'}</small>
    <div className="explorer-head"><h2>{layout ? 'Read the sample statement' : 'Import a local statement'}</h2>
      <MerchantAccess store={store}/>
    </div>
    <p>Unlocked INR PDF with selectable text · Up to {limits.mib} MiB, {limits.pages} pages and {limits.rows.toLocaleString('en-IN')} rows</p>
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
    {storageError && <p role="alert">Device formats could not be loaded. Session-only formats are still available.</p>}
    {!pages.length && !progress && devices.length > 0 && <div className="remembered">
      <h2>Formats {store.getState().encrypted ? "in this vault" : "on this device"}</h2>
      <p>Matching formats apply when you open a PDF. No statement is stored.</p>
      {devices.map(d => <div key={d.id}>{d.name} · v{d.version}
        <button onClick={async () => {
          if (!window.confirm("Delete this remembered format from this browser?")) return
          try {
            if (store.getState().encrypted) {
              if (!await store.getState().saveLayouts(devices.filter(item=>item.id!==d.id))) throw Error()
            } else await updateDevice(d.id,d.version)
            setDevices(items => items.filter(item => item.id !== d.id))
            store.getState().setFormats(store.getState().formats.filter(s => s.id !== d.id))
          } catch { setError("Could not delete the format. Reload and try again.") }
        }}>Delete {d.name}</button>
      </div>)}
    </div>}
    {error && <p role="alert">{error}</p>}
    {pages.length > 0 && <>
      <Mapping fileHash={fileHash} pages={pages} store={store} devices={devices} onDevices={setDevices}/>
      <button onClick={clear}>Discard preview</button>
    </>}
    <Ledger store={store}/>
  </section>
}

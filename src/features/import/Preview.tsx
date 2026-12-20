import { MerchantAccess } from '../merchants/Manager'
import { Ledger } from './Ledger'
import {Screen} from '@/app/Frame'
import {Backup} from '@/app/Backup'
import type {Vault} from '@/adapters/storage/vault'
import {useLocation,useNavigate} from 'react-router-dom'
import {useStore} from 'zustand'
import { compatibleFormats, listFormats, updateDevice, type DeviceFormat } from '@/adapters/storage/formats'
import { Mapping } from './Mapping'
import type { Pages } from '@/adapters/pdf/mapping'
import type { createSession } from '@/app/session'
import { useLayoutEffect, useRef, useState } from 'react'
import { extract, limits, prepareWorker } from '@/adapters/pdf/extract'
import { PreviewError } from '@/adapters/pdf/rows'

type Privacy={vault?:Vault,minutes:number,setMinutes:(n:number)=>void,clearAlias:()=>void}
export function Preview({ layout, revision, store, privacy }: { store: ReturnType<typeof createSession>; layout?: string; revision: number;privacy?:Privacy }) {
  const location=useLocation()
  const navigate=useNavigate()
  const settings=location.pathname==='/settings' && privacy
  const {formats,rows,accounts,lock,reset,error:sessionError}=useStore(store)
  const temporary=formats.filter(f=>!f.device)
  const [notice,setNotice]=useState('')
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

  function back(){
    void navigate(privacy?.vault?'/vault':'/private')
  }
  async function forget(id:string,version:number,persistent:boolean){
    if(!confirm('Delete this layout? Imported transactions and the original PDF will stay unchanged.')) return
    try{
      if(persistent){
        const remaining=devices.filter(d=>d.id!==id)
        if(privacy?.vault){
          if(!await store.getState().saveLayouts(remaining)) throw Error()
        }else await updateDevice(id,version)
        setDevices(remaining)
      }
      store.getState().setFormats(store.getState().formats.filter(s=>s.id!==id))
      setNotice('Layout removed.')
    }catch{setNotice('Could not remove the layout. Reopen the workspace and try again.')}
  }
  return <section className="preview" aria-label="PDF preview" data-revision={revision}>
    {settings && <Screen title="privacy-title" className="privacy-panel" close={back}>
      <div className="flow-title"><h2 id="privacy-title">Privacy &amp; storage</h2><button onClick={back}>Back to import</button></div>
      <div className="privacy-grid">
        <section><small>{settings.vault?'Encrypted on this device':'Temporary · This tab'}</small>
          <h3>{settings.vault?'Vault '+settings.vault.id.slice(0,8):'Private session'}</h3>
          <p>{accounts.length} {accounts.length===1?'account':'accounts'} · {rows.length} {rows.length===1?'transaction':'transactions'}</p>
          <p>PDFs are read in your browser. {settings.vault?'Approved entries stay encrypted in this browser profile. Clearing site data can erase them.':'Your ledger clears on refresh, exit or inactivity. Device layouts remain.'}</p>
          <label>{settings.vault?'Lock vault':'End session'} after inactivity
            <select value={settings.minutes} onChange={e=>settings.setMinutes(Number(e.target.value))}>
              {[2,5,10].map(n=><option key={n} value={n}>{n} minutes</option>)}
            </select>
          </label><p>Applies until you leave this workspace.</p>
        </section>
        <section><h3>Saved layouts</h3>
          <p>Layouts store column settings. Use generic names without account details.</p>
          {storageError?<p role="alert">Device layouts unavailable.</p>:!ready?<p>Loading layouts…</p>:
            !devices.length && !temporary.length && <p>No saved layouts yet.</p>}
          {(pages.length>0 || progress) && <p>Finish or discard the preview before removing layouts.</p>}
          {[...devices.map(d=>({...d,device:true})),...temporary].map(d=><div className="privacy-row" key={d.id}>
            <span>{d.name} · {d.device?settings.vault?'Vault':'Device':'Session'}</span>
            <button aria-label={'Remove '+d.name} disabled={!!pages.length||!!progress} onClick={()=>void forget(d.id,d.version,!!d.device)}>Remove</button>
          </div>)}
          <p role="status">{notice}</p>
        </section>
        {settings.vault?<section><h3>Backup and recovery</h3>
          <Backup vault={settings.vault}/>
          <p>Lock first, then select Restore backup or Delete vault. Restoring creates a separate vault. Deletion leaves downloaded backups and PDFs on disk.</p>
          <button onClick={()=>{back();lock()}}>Lock and manage vaults</button>
        </section>:<section><h3>Clear workspace</h3>
          <p>Remove accounts, transactions, drafts and temporary layouts. Device layouts and files on disk remain.</p>
          <button className="danger" onClick={async()=>{
            if(!confirm('Clear this temporary workspace, including the preview and all unsaved changes?')) return
            settings.clearAlias()
            await reset()
            if(!store.getState().error) back()
          }}>Clear temporary workspace</button>
          {sessionError && <p role="alert">{sessionError}</p>}
        </section>}
      </div>
    </Screen>}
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

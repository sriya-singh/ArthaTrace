import {Start,Workspace} from './Frame'
import { Backup } from './Backup'
import type { Vault } from '@/adapters/storage/vault'
import { Preview } from '../features/import/Preview'
import { useLayoutEffect, useState } from 'react'
import { useStore } from 'zustand'
import { Link } from 'react-router-dom'
import { LockKeyhole, Plus, Trash2 } from 'lucide-react'
import { createSession } from './session'

export function PrivateSession({active,onLocked}:{active?:{vault:Vault,store:ReturnType<typeof createSession>},onLocked?:()=>void}) {
  const [store] = useState(() => active?.store ?? createSession('private'))
  const { accounts, revision, mode, lock, add, reset, error } = useStore(store)
  const [alias, setAlias] = useState('')
  const [minutes,setMinutes]=useState(10)
  useLayoutEffect(()=>()=>lock(),[lock])

  useLayoutEffect(() => {
    const timeout=minutes*60000
    let deadline = Date.now() + timeout
    let timer: number
    function end() {
      setAlias('')
      lock()
    }
    function check() {
      if (Date.now() >= deadline) end()
    }
    function activity() {
      if (Date.now() >= deadline) return end()
      deadline = Date.now() + timeout
      window.clearTimeout(timer)
      timer = window.setTimeout(end, timeout)
    }
    const events = ['keydown', 'pointerdown', 'input', 'wheel']
    activity()
    events.forEach(event => window.addEventListener(event, activity, true))
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pagehide', end)
    return () => {
      window.clearTimeout(timer)
      events.forEach(event => window.removeEventListener(event, activity, true))
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pagehide', end)
    }
  }, [lock,minutes])

  useLayoutEffect(()=>{
    if (mode==='locked') onLocked?.()
  },[mode,onLocked])
  if (mode === 'locked') return <Start><section>
    <small>Private session</small>
    <h1 role="status">Session ended</h1>
    <p>This tab’s temporary workspace has been cleared. There is no saved copy to unlock.</p>
    <Link to="/" className="action">Back to start</Link>
  </section></Start>

  return <Workspace store={store}>
    <section>
      {active ? <>
      <small>Vault · {active.vault.id.slice(0,8)} · Synthetic data only</small>
      <h1>Vault unlocked</h1>
      <p>Accounts and approved imports save automatically. Locks on refresh, leaving or {minutes} minutes idle.</p>
      <button className="session-lock" onClick={lock}><LockKeyhole size={18}/> Lock vault</button>
      <Backup vault={active.vault}/>
      </> : <>
      <small>This tab only</small>
      <h1>Private workspace</h1>
      <p>Refresh, leave, lock or stay idle for {minutes} minutes to clear this session. Remembered formats remain.</p>
      <button className="session-lock" onClick={() => { setAlias(''); lock() }}><LockKeyhole size={18}/> Lock and end session</button></>}
    </section>
    <aside className="accounts">
      <h2>{active ? "Vault accounts" : "Session accounts"}</h2>
      <p id="hint">Choose where transactions go in <strong>Review import</strong>. Add a nickname here or there. Never enter account numbers.</p>
      <form autoComplete="off" onSubmit={async event => {
        event.preventDefault()
        if (await add(alias)) setAlias('')
      }}>
        <label htmlFor="alias">Account nickname
        <input id="alias" placeholder="e.g. Everyday spending" required maxLength={40}
          value={alias} onChange={event => setAlias(event.target.value)} aria-describedby="hint"/>
        </label>
        <button className="action" disabled={!alias.trim()}>Add account <Plus size={18}/></button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div aria-live="polite">
        {accounts.length ? <ul>{accounts.map(account =>
          <li key={account.id}>{account.alias} <strong>INR</strong></li>)}</ul> : <p>{active ? "No accounts in this vault." : "No accounts in this session."}</p>}
      </div>
      {!active && accounts.length > 0 && <button onClick={() => {
        if (window.confirm('Clear the session ledger, accounts, preview and temporary formats? Remembered formats will remain.')) {
          setAlias('')
          void reset()
        }
      }}><Trash2 size={17}/> Clear session</button>}
    </aside>
    <Preview store={store} revision={revision} privacy={{vault:active?.vault,minutes,setMinutes,clearAlias:()=>setAlias('')}}/>
  </Workspace>
}

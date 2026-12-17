import { Preview } from '../features/import/Preview'
import { useLayoutEffect, useState } from 'react'
import { useStore } from 'zustand'
import { Link } from 'react-router-dom'
import { LockKeyhole, Plus, Trash2 } from 'lucide-react'
import { createSession } from './session'

const timeout = 10 * 60 * 1000

export function PrivateSession() {
  const [store] = useState(() => createSession('private'))
  const { accounts, epoch, revision, mode, lock, add, reset, error } = useStore(store)
  const [alias, setAlias] = useState('')

  useLayoutEffect(() => {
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
      lock()
    }
  }, [lock])

  if (mode === 'locked') return <section>
    <small>Private session</small>
    <h1 role="status">Session ended</h1>
    <p>This tab’s temporary workspace has been cleared. There is no saved copy to unlock.</p>
    <Link to="/" className="action">Back to start</Link>
  </section>

  return <>
    <section>
      <small>Private session · This tab only</small>
      <h1>Your accounts</h1>
      <p>Leaving this page, refreshing, locking or staying inactive for 10 minutes clears this session. Only formats you choose to remember survive. Accounts and PDFs stay temporary.</p>
      <button className="action" onClick={() => { setAlias(''); lock() }}><LockKeyhole size={18}/> Lock and end session</button>
    </section>
    <aside>
      <form autoComplete="off" onSubmit={async event => {
        event.preventDefault()
        if (await add(alias)) setAlias('')
      }}>
        <label htmlFor="alias">Account nickname</label>
        <input id="alias" placeholder="e.g. Everyday spending" required maxLength={40}
          value={alias} onChange={event => setAlias(event.target.value)} aria-describedby="hint"/>
        <p id="hint">Use a fictional nickname only. No account numbers. No statements are saved after this session.</p>
        <button className="action" disabled={!alias.trim()}>Add account <Plus size={18}/></button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div aria-live="polite">
        {accounts.length ? <ul>{accounts.map(account =>
          <li key={account.id}>{account.alias} <strong>INR</strong></li>)}</ul> : <p>No accounts in this session.</p>}
      </div>
      {accounts.length > 0 && <button onClick={() => {
        if (window.confirm('Clear the session ledger, accounts, preview and temporary formats? Remembered formats will remain.')) {
          setAlias('')
          void reset()
        }
      }}><Trash2 size={17}/> Clear session</button>}
    </aside>
    <Preview store={store} key={epoch} revision={revision}/>
  </>
}

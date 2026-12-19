import {Start} from './Frame'
import { useEffect, useState } from 'react'
import { Password } from './Backup'
import { Link } from 'react-router-dom'
import { createVault, deleteVault, listVaults, unlockVault, type Vault } from '@/adapters/storage/vault'
import { backupLimit, restoreBackup } from '@/adapters/storage/protection'
import { createSession } from './session'
import { PrivateSession } from './PrivateSession'

function supported() {
  const allowed = location.origin === 'https://arthatrace.pages.dev' ||
    ['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  try { return allowed && window.isSecureContext && !!crypto.subtle && !!window.indexedDB && !!window.BroadcastChannel }
  catch { return false }
}
type Active = {vault:Vault,store:ReturnType<typeof createSession>}
type Action = 'Create vault'|'Unlock vault'|'Restore backup'|'Delete vault'

export function VaultPage() {
  const [active,setActive] = useState<Active>()
  if (!supported()) return <Start><section><h1>Vault unavailable</h1>
    <p>Open https://arthatrace.pages.dev or localhost in a browser with Web Crypto, IndexedDB and BroadcastChannel enabled.</p>
    <Link className="action" to="/private">Start temporary session</Link></section></Start>
  return active ? <PrivateSession active={active} onLocked={()=>setActive(undefined)}/> : <Start><Gate enter={setActive}/></Start>
}

function Gate({enter}:{enter:(active:Active)=>void}) {
  const [ids,setIds] = useState<string[]>([])
  const [selected,select] = useState('')
  const [action,choose] = useState<Action>('Create vault')
  const [busy,setBusy] = useState(true)
  const [error,fail] = useState('')
  const [message,tell] = useState('')
  const [job] = useState(()=>new AbortController())
  const creating = action==='Create vault' || action==='Restore backup'
  const deleting = action==='Delete vault'
  useEffect(()=>{
    const cancel = ()=>job.abort()
    window.addEventListener('pagehide',cancel)
    listVaults().then(items=>{
      setIds(items)
      if (items.length) { select(items[0]); choose('Unlock vault') }
      setBusy(false)
    }).catch(()=>fail('Cannot open local storage. Check browser permissions and reload.'))
    return ()=>{ cancel(); window.removeEventListener('pagehide',cancel) }
  },[job])

  async function submit(form:HTMLFormElement) {
    if (busy) return
    fail('')
    tell('')
    const data = new FormData(form)
    const password = String(data.get('password'))
    const backup = String(data.get('backup'))
    if (creating && password!==data.get('confirmation')) return fail('Vault passphrases must match.')
    if (action==='Restore backup' && password===backup) return fail('Use a different passphrase for your new vault.')
    setBusy(true)
    form.reset()
    try {
      if (deleting) {
        if (!window.confirm('Permanently delete vault '+selected.slice(0,8)+' and all its data from this browser? PDFs and downloaded backups remain.')) return
        await deleteVault(selected)
        const items = await listVaults()
        setIds(items)
        select(items[0] ?? '')
        choose(items.length ? 'Unlock vault' : 'Create vault')
        tell('Vault deleted from this browser.')
        return
      }
      let source
      if (action==='Restore backup') {
        const file = data.get('file')
        if (!(file instanceof File) || !file.size || file.size>backupLimit) throw Error()
        source = await restoreBackup(await file.text(),backup)
      }
      job.signal.throwIfAborted()
      const vault = creating ? await createVault(password,job.signal,source) : await unlockVault(selected,password,job.signal)
      try {
        const initial = await vault.repo.load()
        job.signal.throwIfAborted()
        const store = createSession('private',vault,initial)
        vault.listen(store.getState().lock)
        enter({vault,store})
      } catch(error) { vault.repo.lock(); throw error }
    } catch {
      fail(deleting ? 'Could not verify deletion. Close other tabs and reload.' :
        action==='Unlock vault' ? 'Cannot unlock. Check the passphrase or restore a valid backup.' :
        action==='Restore backup' ? 'Restore failed. Check the file, backup passphrase and available storage.' :
        'Cannot save this vault. Check storage permissions and free space.')
    } finally { setBusy(false) }
  }

  return <>
    <section>
      <small>Stored in this browser · Synthetic data only</small>
      <h1>Encrypted vault</h1>
      <p>Saved in this browser profile. Clearing site data or losing the passphrase can mean losing access. Keep an encrypted backup.</p>
      <p>No signup or password reset. Security review pending.</p>
      <Link className="back" to="/private">Use a temporary session instead</Link>
    </section>
    <aside className="vault-form">
      <h2>{action}</h2>
      <form key={action} autoComplete="off" onSubmit={event=>{event.preventDefault();void submit(event.currentTarget)}}>
        <fieldset disabled={busy}>
          {!creating && <label>Local vault<select value={selected} onChange={e=>select(e.target.value)}>
            {ids.map(id=><option key={id} value={id}>Vault · {id.slice(0,8)}</option>)}
          </select></label>}
          {action==='Restore backup' && <>
            <p>Restores a separate vault. Existing vaults stay unchanged.</p>
            <label>Encrypted backup file<input type="file" name="file" required accept=".arthatrace,application/json"/></label>
            <Password label="Backup passphrase" name="backup"/>
          </>}
          {creating && <p>Choose a unique vault passphrase of 12 or more characters.</p>}
          {deleting ? <p>Deletes all accounts, imports and formats in this vault. This cannot be undone.</p> :
            <Password label={creating ? 'New vault passphrase' : 'Vault passphrase'} name="password" confirm={creating}/>}
          <button className={deleting ? 'danger' : 'action'}>{busy ? 'Working…' : action}</button>
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <div className="vault-links">
        {(['Unlock vault','Create vault','Restore backup','Delete vault'] as Action[]).map(a=>
          a!==action && (ids.length>0 || a==='Restore backup' || a==='Create vault') &&
          <button key={a} disabled={busy} onClick={()=>{fail('');tell('');choose(a)}}>{a}</button>)}
      </div>
    </aside>
  </>
}

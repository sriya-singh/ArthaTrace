import { useLayoutEffect, useState } from 'react'
import type { Vault } from '@/adapters/storage/vault'

export function Password({label,name,confirm=false}:{label:string,name:string,confirm?:boolean}) {
  return <>
    <label>{label}<input type="password" name={name} minLength={12} maxLength={256} required autoComplete="off"/></label>
    {confirm && <label>Confirm passphrase<input type="password" name="confirmation" minLength={12} maxLength={256} required autoComplete="off"/></label>}
  </>
}

export function Backup({vault}:{vault:Vault}) {
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const [job] = useState(()=>new AbortController())
  useLayoutEffect(()=>()=>job.abort(),[job])
  return <details className="vault-form">
    <summary>Export encrypted backup</summary>
    <p>Use a separate passphrase of at least 12 characters. Keep the file and passphrase safe. Neither can be recovered.</p>
    <form autoComplete="off" onSubmit={async event=>{
      event.preventDefault()
      if (busy) return
      const data = new FormData(event.currentTarget)
      const password = String(data.get('backup'))
      event.currentTarget.reset()
      if (password!==data.get('confirmation')) return setMessage('Passphrases must match.')
      setBusy(true)
      setMessage('')
      try {
        const text = await vault.backup(password)
        if (job.signal.aborted) return
        const url = URL.createObjectURL(new Blob([text],{type:'application/json'}))
        const link = document.createElement('a')
        link.href = url
        link.download = 'ArthaTrace-'+new Date().toISOString().slice(0,10)+'.arthatrace'
        link.click()
        const release = ()=>URL.revokeObjectURL(url)
        job.signal.addEventListener('abort',release,{once:true})
        setTimeout(release,30000)
        setMessage('Download requested. Check your downloads before deleting the vault.')
      } catch(error) {
        setMessage(error instanceof Error && error.message==='Reused password' ? 'Use a different passphrase from the vault.' : 'Backup failed. Reopen the vault and try again.')
      } finally { setBusy(false) }
    }}>
      <Password label="Backup passphrase" name="backup" confirm/>
      <button disabled={busy}>Download backup</button>
      <p role="status">{message}</p>
    </form>
  </details>
}

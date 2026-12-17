import { useLayoutEffect, useState, useRef } from 'react'
import { useStore } from 'zustand'
import type { createSession } from '@/app/session'
import { money } from '@/domain/ledger/reconcile'

export type Store = ReturnType<typeof createSession>

export function Ledger({store}:{store:Store}) {
  const {rows,batches,accounts,undo,error,mode} = useStore(store)
  const [offset,setOffset] = useState(0)
  const panel = useRef<HTMLElement>(null)
  useLayoutEffect(()=>{ panel.current?.scrollIntoView({block:"nearest"}) },[batches.length])
  if (!batches.length) return null
  const last = batches.at(-1)!
  return <section ref={panel} className="ledger" aria-label="Session ledger">
    <h2>Session ledger</h2>
    <p role="status">{rows.length} {rows.length === 1 ? 'transaction' : 'transactions'} · {batches.length} {batches.length === 1 ? 'import' : 'imports'} · Cleared on refresh or lock</p>
    {mode === 'demo' && error && <p role="alert">{error}</p>}
    {batches.map(batch => <p key={batch.id}>
      <strong>{accounts.find(a=>a.id===batch.accountId)?.alias}</strong> · {String(batch.start)} – {String(batch.end)}
      {' · '}{String(batch.count)} added · Statement {String(batch.status)} · {batch.partial ? 'Partial coverage' : 'Complete coverage'}
    </p>)}
    <button onClick={() => {
      if (window.confirm('Remove the most recent import and its transactions from this session?')) void undo(last.id)
    }}>Undo last import</button>
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Committed transactions">
      <table aria-label="Session transactions">
        <thead><tr>{['Account','Date','Particulars','Net','Balance','Page / line'].map(s=><th key={s}>{s}</th>)}</tr></thead>
        <tbody>{rows.slice(offset,offset+10).map(r=><tr key={r.id}>
          <td>{accounts.find(a=>a.id===r.accountId)?.alias}</td><td>{r.postedOn}</td><td>{r.description}</td>
          <td>{money(r.amountPaise)}</td><td>{r.balancePaise === undefined ? '—' : money(r.balancePaise)}</td>
          <td>{r.source.page} / {r.source.row}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <div className="pager">
      <button disabled={!offset} onClick={()=>setOffset(offset-10)}>Previous ledger rows</button>
      <button disabled={offset+10>=rows.length} onClick={()=>setOffset(offset+10)}>Next ledger rows</button>
    </div>
  </section>
}

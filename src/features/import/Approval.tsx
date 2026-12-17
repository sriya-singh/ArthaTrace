import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useStore } from 'zustand'
import type { Pages } from '@/adapters/pdf/mapping'
import type { Row } from '@/adapters/pdf/rows'
import { checkLedger, money, overlaps, parseTotals, reconcile, type Movement } from '@/domain/ledger/reconcile'
import { published, movement, transactions } from './statement'
import type { Store } from './Ledger'

type Props = {
  store: Store
  fileHash: string
  pages: Pages
  rows: Row[]
  reverse: boolean
  rejected: number
  highlight: (page:number,line:number) => void
}
const labels = {opening:'Opening balance',closing:'Closing balance',credits:'Published credits',debits:'Published debits'}

export function Approval({store,fileHash,pages,rows,reverse,rejected,highlight}:Props) {
  const {accounts,rows:ledger,batches,revision,commit,mode} = useStore(store)
  const [account,setAccount] = useState('')
  const accountId = account || (accounts.length === 1 ? accounts[0].id : '')
  const [start,setStart] = useState(mode === 'demo' ? '2026-07-01' : rows[0].date)
  const [end,setEnd] = useState(mode === 'demo' ? '2026-12-31' : rows.at(-1)!.date)
  const [complete,setComplete] = useState(mode === 'demo')
  const [ack,setAck] = useState(false)
  const detected = useMemo(()=>published(pages,reverse),[pages,reverse])
  const [values,setValues] = useState(detected)
  const [choices,setChoices] = useState<Record<number,string>>({})
  const [busy,setBusy] = useState(false)
  const [failed,setFailed] = useState(false)
  const task = useRef<AbortController | null>(null)
  useLayoutEffect(()=>()=>{ task.current?.abort() },[])
  const replay = batches.some(b => b.accountId === accountId && b.fileHash === fileHash)
  const incoming = useMemo(()=>rows.map(movement),[rows])
  const existing = useMemo(()=>ledger.filter(r=>r.accountId===accountId).map(r=>({
    ...r,description:r.description ?? '',source:{format:'pdf' as const,page:r.source.page ?? 1,row:r.source.row},
  })),[ledger,accountId])
  const priorById = useMemo(()=>new Map(existing.map(row=>[row.id,row])),[existing])
  const candidates = useMemo(()=>overlaps(incoming,existing),[incoming,existing])
  const pending = candidates.some((match,i)=>match && !choices[i])
  const included = incoming.filter((_,i)=>choices[i] !== 'skip')
  const excluded = incoming.length-included.length
  const partial = !complete || excluded > 0
  const report = useMemo(()=>{
    try {
      const totals = parseTotals(values)
      const statement = reconcile(incoming,totals)
      const merged = [...existing,...incoming.filter((_,i)=>choices[i] !== 'skip')]
        .sort((a,b)=>a.postedOn.localeCompare(b.postedOn))
      // Check the resulting ledger independently, including rows already present.
      const periods = batches.filter(b=>b.accountId===accountId).map(b=>({start:String(b.start),end:String(b.end)}))
      const combined = checkLedger(merged,[...periods,{start,end}])
      const accepted = reconcile(incoming.filter((_,i)=>choices[i] !== 'skip'),{})
      return {statement,combined,accepted,totals,merged}
    } catch { return null }
  },[incoming,existing,values,choices,batches,accountId,start,end])
  const coverage = start && end && start<=rows[0].date && end>=rows.at(-1)!.date && start<=end
  const unavailable = report?.statement.status === 'Unavailable'
  const blocked = !accountId ? 'Add or select an account nickname above.' :
    replay ? 'Already imported for this account. No rows added.' :
    rejected ? 'Resolve excluded lines in the mapping before approval.' :
    !coverage ? 'Coverage must include every posting date.' :
    !report ? 'Check the INR amounts and date order. Values must stay within the safe paise range.' :
    report.statement.differences.length ? 'Correct the statement mismatch before approval.' :
    pending ? 'Decide how to handle each possible overlap.' :
    !included.length ? 'No new transactions selected.' :
    report.combined.differences.length ? 'The combined ledger has a balance mismatch. Check overlaps, gaps and transaction order.' :
    unavailable && !ack ? 'Acknowledge the missing balances before approval.' : ''

  async function approve() {
    if (busy || blocked || !report) return
    const job = new AbortController()
    task.current = job
    setBusy(true)
    setFailed(false)
    try {
      const id = crypto.randomUUID()
      const records = await transactions(included,accountId,id)
      if (job.signal.aborted) return
      const ok = await commit(revision,{
        id,accountId,fileHash,start,end,partial,format:'pdf',parserVersion:1,
        status:report.statement.status,totals:report.totals,excluded,count:records.length,
        decisions:Object.entries(choices).map(([key,decision])=>({
          source:incoming[Number(key)].source,decision,existing:candidates[Number(key)]?.existing,
        })),
        acknowledged:unavailable && ack,createdAt:new Date().toISOString(),
      },records)
      if (!ok) setFailed(true)
    } catch { setFailed(true) }
    finally { setBusy(false) }
  }

  const location = (r:Movement) => 'Page '+r.source.page+' · line '+r.source.row
  return <section className="ledger" aria-label="Statement reconciliation">
    <h2>Check and import</h2>
    <p>All statement rows are checked before preview filters or overlap decisions. Confirm the dates covered by your PDF.</p>
    <fieldset disabled={busy}>
      <div className="options">
        <label>Ledger account<select aria-label="Ledger account" value={accountId} onChange={e=>{
          setAccount(e.target.value); setChoices({}); setAck(false)
        }}>
          {!accountId && <option value="">Choose account</option>}
          {accounts.map(a=><option key={a.id} value={a.id}>{a.alias}</option>)}
        </select></label>
        <label>Coverage start<input type="date" value={start} onChange={e=>{setStart(e.target.value);setComplete(false)}}/></label>
        <label>Coverage end<input type="date" value={end} onChange={e=>{setEnd(e.target.value);setComplete(false)}}/></label>
      </div>
      <label><input type="checkbox" checked={complete} onChange={e=>setComplete(e.target.checked)}/> Statement covers this entire period</label>
      <p>Enter missing balances and published totals if available. Leave unavailable values blank. Zero is a reported value.</p>
      <div className="options">{(Object.keys(labels) as (keyof typeof labels)[]).map(field =>
        <label key={field}>{labels[field]} ₹
          <input autoComplete="off" placeholder="Unavailable" readOnly={!!detected[field]} value={values[field]}
            onChange={e=>{setValues({...values,[field]:e.target.value});setAck(false)}}/>
        </label>)}</div>
      <p>{pages.length} pages · {incoming.length} parsed · {rejected} rejected · {candidates.filter(Boolean).length} possible duplicates</p>
      {report && <>
        <h3>Statement · {rejected ? 'Incomplete' : report.statement.status}</h3>
        <p>Credits {money(report.statement.credits)} · Debits {money(report.statement.debits)} · Net {money(report.statement.net)}</p>
        {report.statement.differences.map((d,i)=><div className="mismatch" key={i}>
          <strong>{d.label}</strong> · Expected {money(d.expected)} · Reported {money(d.reported)} · Difference {money(d.delta)}
          {d.index !== undefined && <button onClick={()=>{
            const source = incoming[d.index!].source
            highlight(source.page,source.row)
          }}>Show {location(incoming[d.index])}</button>}
        </div>)}
        {unavailable && <label><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/>
          I understand that missing balances prevent full verification.</label>}
      </>}
      {!replay && candidates.some(Boolean) && <div className="overlaps">
        <h3>Possible overlaps</h3>
        {candidates.map((match,i)=>match && <div key={i}>
          <p>{match.reason} · {location(incoming[i])} · {incoming[i].postedOn} · {incoming[i].description} · {money(incoming[i].amountPaise)}</p>
          {match.existing && priorById.has(match.existing) && <p>Already in ledger · {priorById.get(match.existing)?.postedOn} · {priorById.get(match.existing)?.description} · {money(priorById.get(match.existing)!.amountPaise)}</p>}
          <select aria-label={'Decision for '+location(incoming[i])} value={choices[i] ?? ''} onChange={e=>setChoices({...choices,[i]:e.target.value})}>
            <option value="">Choose an action</option><option value="keep">Keep as separate transaction</option>
            <option value="skip">Exclude duplicate</option>
          </select>
        </div>)}
      </div>}
      {report && !replay && !pending && <>
        <p>{included.length} selected · {excluded} excluded · {partial ? 'Partial' : 'Complete'} coverage · Selected net {money(report.accepted.net)}</p>
        <p>Combined ledger · {report.merged.length} rows · {report.combined.differences.length ? 'Mismatch' :
          report.combined.gaps ? "Coverage gaps · checked each period separately" :
          report.combined.missing || report.merged.length < 2 ? 'Running checks unavailable' : 'Adjacent balances agree'}</p>
        {report.combined.differences.slice(0,5).map((d,i)=><p className="mismatch" key={i}>
          {location(report.merged[d.index!])} · Expected {money(d.expected)} · Reported {money(d.reported)} · Difference {money(d.delta)}
        </p>)}
      </>}
      <p role="status">{blocked || 'Approval adds selected rows to this session only. Refresh or lock clears the ledger.'}</p>
      {failed && <p role="alert">Import failed. Check the current workspace and retry.</p>}
      <button className="action" disabled={!!blocked || busy} onClick={approve}>{busy ? 'Committing…' : 'Approve and commit'}</button>
    </fieldset>
  </section>
}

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
  close: () => void
  highlight: (page:number,line:number) => void
}
const labels = {opening:'Opening balance',closing:'Closing balance',credits:'Published credits',debits:'Published debits'}

export function Approval({store,fileHash,pages,rows,reverse,rejected,highlight,close}:Props) {
  const {accounts,rows:ledger,batches,revision,commit,mode} = useStore(store)
  const [nickname,setNickname] = useState('')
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
  const blocked = !accountId ? 'Choose an account or add a nickname.' :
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
  return <section className="approval" aria-label="Statement reconciliation">
    <div className="approval-top">
      <div>
        <small>{mode === 'demo' ? 'Synthetic demo' : 'Private session'} · {pages.length} pages · {incoming.length} transactions</small>
        <h2 id="import-title">Review import</h2>
      </div>
      <button aria-label="Close review" disabled={busy} onClick={close}>×</button>
    </div>
    <fieldset className="approval-body" disabled={busy}>
      <div className="statement-summary">
        <div className="summary-line">
          <strong data-state={report?.statement.status}>Statement · {report?.statement.status ?? 'Check amounts'}</strong>
          <span>{replay ? 'Already in ledger' : candidates.filter(Boolean).length+' possible duplicates'}</span>
        </div>
        {report && <dl>{(['credits','debits','net'] as const).map(key=>
          <div key={key}><dt>{key}</dt><dd>{money(report.statement[key])}</dd></div>
        )}</dl>}
      </div>
      {!accounts.length && <form className="inline-account" autoComplete="off" onSubmit={async event=>{
        event.preventDefault()
        if (await store.getState().add(nickname)) setNickname('')
      }}>
        <label>New account nickname<input placeholder="e.g. Everyday" required maxLength={40} value={nickname} onChange={e=>setNickname(e.target.value)}/></label>
        <button disabled={!nickname.trim()}>Add account</button>
      </form>}
      <div className="options period">
        {accounts.length > 0 && <label>Ledger account<select aria-label="Ledger account" value={accountId} onChange={e=>{
          setAccount(e.target.value); setChoices({}); setAck(false)
        }}>
          {!accountId && <option value="">Choose account</option>}
          {accounts.map(a=><option key={a.id} value={a.id}>{a.alias}</option>)}
        </select></label>}
        <label>Coverage start<input type="date" value={start} onChange={e=>{setStart(e.target.value);setComplete(false)}}/></label>
        <label>Coverage end<input type="date" value={end} onChange={e=>{setEnd(e.target.value);setComplete(false)}}/></label>
      </div>
      <label className="check"><input type="checkbox" checked={complete} onChange={e=>setComplete(e.target.checked)}/> Statement covers this entire period</label>
      <div className="options amounts">{(Object.keys(labels) as (keyof typeof labels)[]).map(field =>
        <label key={field}>{labels[field]} ₹
          <input autoComplete="off" placeholder="If available" readOnly={!!detected[field]} value={values[field]}
            onChange={e=>{setValues({...values,[field]:e.target.value});setAck(false)}}/>
        </label>)}</div>
      <p>Leave missing amounts blank. Preview filters do not limit the import.</p>
      {report && <>
        {report.statement.differences.map((d,i)=><div className="mismatch" key={i}>
          <strong>{d.label}</strong> · Expected {money(d.expected)} · Reported {money(d.reported)} · Difference {money(d.delta)}
          {d.index !== undefined && <button onClick={()=>{
            const source = incoming[d.index!].source
            highlight(source.page,source.row)
          }}>Show {location(incoming[d.index])}</button>}
        </div>)}
        {unavailable && <label className="check"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/>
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
    </fieldset>
    <div className="approval-bottom">
      <p role="status">{blocked || "Session only. Refreshing or locking clears the ledger."}</p>
      {failed && <p role="alert">Import failed. Check the current workspace and retry.</p>}
      <button className="action" disabled={!!blocked || busy} onClick={approve}>{busy ? 'Committing…' : 'Approve and commit'}</button>
    </div>
  </section>
}

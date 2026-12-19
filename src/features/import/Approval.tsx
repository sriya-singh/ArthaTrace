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
  rejected: Row[]
  close: () => void
  highlight: (page:number,line:number) => void
}
const labels = {opening:'Opening balance',closing:'Closing balance',credits:'Published credits',debits:'Published debits'}

export function Approval({store,fileHash,pages,rows,reverse,rejected,highlight,close}:Props) {
  const {accounts:allAccounts,rows:ledger,batches,revision,commit,mode,encrypted} = useStore(store)
  const accounts = useMemo(()=>allAccounts.filter(a=>!a.cash),[allAccounts])
  const [nickname,setNickname] = useState('')
  const [account,setAccount] = useState('')
  const creating = !accounts.length || account === 'new'
  const accountId = creating ? '' : account || (accounts.length === 1 ? accounts[0].id : '')
  const destination = accounts.find(a=>a.id===accountId)?.alias
  const [start,setStart] = useState(mode === 'demo' ? '2026-07-01' : rows[0].date)
  const [end,setEnd] = useState(mode === 'demo' ? '2026-12-31' : rows.at(-1)!.date)
  const [complete,setComplete] = useState(mode === 'demo')
  const [ack,setAck] = useState(false)
  const [ignore,setIgnore] = useState(false)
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
  const excluded = incoming.length-included.length+rejected.length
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
  const status = rejected.length && report?.statement.status === 'Verified' ? 'Partial' : report?.statement.status
  const blocked = !accountId ? 'Choose or add a destination account.' :
    replay ? 'Already imported for this account. No rows added.' :
    rejected.length && !ignore ? 'Review the skipped lines and confirm partial import.' :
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
        id,accountId,fileHash,start,end,partial,format:'pdf',parserVersion:1,synthetic:mode==='demo',
        status,totals:report.totals,excluded,count:records.length,
        skippedLines:rejected.map(({page,line,issue})=>({page,line,issue})),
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
        <small>{mode === 'demo' ? 'Synthetic demo' : encrypted ? 'Encrypted vault' : 'Private session'} · {pages.length} {pages.length===1 ? "page" : "pages"} · {incoming.length} {incoming.length===1 ? "transaction" : "transactions"}</small>
        <h2 id="import-title">Review import</h2>
      </div>
      <button aria-label="Close review" disabled={busy} onClick={close}>×</button>
    </div>
    <div className="approval-body">
    <fieldset disabled={busy}>
      <div className="destination">
        {accounts.length > 0 && <label>Import into<select aria-label="Import into" value={creating ? "new" : accountId} onChange={e=>{
          setAccount(e.target.value); setChoices({}); setAck(false); setIgnore(false)
        }}>
          {!accountId && <option value="">Choose account</option>}
          {accounts.map(a=><option key={a.id} value={a.id}>{a.alias}</option>)}
          {mode === 'private' && <option value="new">+ New account</option>}
        </select></label>}
      {creating && <form className="inline-account" autoComplete="off" onSubmit={async event=>{
        event.preventDefault()
        if (await store.getState().add(nickname)) {
          setAccount(store.getState().accounts.find(a=>a.alias===nickname.trim())?.id ?? '')
          setNickname('')
        }
      }}>
        <label>New account nickname<input placeholder="e.g. Everyday" required maxLength={40} value={nickname} onChange={e=>setNickname(e.target.value)}/></label>
        <button disabled={!nickname.trim()}>Add account</button>
      </form>}
      {creating && <p>These transactions will go to this nickname. No account numbers.</p>}
      {creating && store.getState().error && <p role="alert">{store.getState().error}</p>}
      </div>
      <div className="statement-summary">
        <div className="summary-line">
          <strong data-state={status}>Statement · {status ?? 'Check amounts'}</strong>
          <span>{replay ? 'Already in ledger' : candidates.filter(Boolean).length+' possible duplicates'}</span>
        </div>
        {report && <dl>{(['credits','debits','net'] as const).map(key=>
          <div key={key}><dt>{key}</dt><dd>{money(report.statement[key])}</dd></div>
        )}</dl>}
      </div>
      <div className="options period">
        <label>Coverage start<input type="date" value={start} onChange={e=>{setStart(e.target.value);setComplete(false)}}/></label>
        <label>Coverage end<input type="date" value={end} onChange={e=>{setEnd(e.target.value);setComplete(false)}}/></label>
      </div>
      {rejected.length ? <>
        <details className="issues">
          <summary>Skipped lines ({rejected.length}) · Totals may be incomplete</summary>
          {rejected.map(r=><p key={r.page+':'+r.line}>Page {r.page} · line {r.line} — {r.issue}</p>)}
        </details>
        <label className="check"><input type="checkbox" checked={ignore} onChange={e=>setIgnore(e.target.checked)}/>
          Ignore excluded lines and import with partial coverage</label>
      </> : <label className="check"><input type="checkbox" checked={complete} onChange={e=>setComplete(e.target.checked)}/> Statement covers this entire period</label>}
      <div className="options amounts">{(Object.keys(labels) as (keyof typeof labels)[]).map(field =>
        <label key={field}>{labels[field]} ₹
          <input autoComplete="off" placeholder="If available" readOnly={!!detected[field]} value={values[field]}
            onChange={e=>{setValues({...values,[field]:e.target.value});setAck(false)}}/>
        </label>)}</div>
      <p>Leave unknown amounts blank. Preview filters don’t affect imports.</p>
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
        <h3>Possible overlaps ({candidates.filter(Boolean).length})</h3>
        <div className="bulk-decisions">
          <button type="button" onClick={()=>setChoices(Object.fromEntries(candidates.flatMap((m,i)=>m?[[i,'skip']]:[])))}>Exclude all duplicates</button>
          <button type="button" onClick={()=>setChoices(Object.fromEntries(candidates.flatMap((m,i)=>m?[[i,'keep']]:[])))}>Keep all as separate</button>
          <button type="button" onClick={()=>setChoices({})}>Reset decisions</button>
        </div>
        <div className="overlap-list">{candidates.map((match,i)=>match && <div key={i}>
          <p>{match.reason} · {location(incoming[i])} · {incoming[i].postedOn} · {incoming[i].description} · {money(incoming[i].amountPaise)}</p>
          {match.existing && priorById.has(match.existing) && <p>Already in ledger · {priorById.get(match.existing)?.postedOn} · {priorById.get(match.existing)?.description} · {money(priorById.get(match.existing)!.amountPaise)}</p>}
          <select aria-label={'Decision for '+location(incoming[i])} value={choices[i] ?? ''} onChange={e=>setChoices({...choices,[i]:e.target.value})}>
            <option value="">Choose an action</option><option value="keep">Keep as separate transaction</option>
            <option value="skip">Exclude duplicate</option>
          </select>
        </div>)}</div>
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
    </div>
    <div className="approval-bottom">
      <p role="status">{blocked || <>{included.length} selected → <strong>{destination}</strong> · {encrypted ? "Save to vault" : "Session only"}</>}</p>
      {failed && <p role="alert">Import failed. Check the current workspace and retry.</p>}
      <button className="action" disabled={!!blocked || busy} onClick={approve}>{busy ? 'Committing…' : 'Approve and commit'}</button>
    </div>
  </section>
}

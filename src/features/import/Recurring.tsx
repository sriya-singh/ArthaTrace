import {Screen} from '@/app/Frame'
import {useMemo,useState} from 'react'
import {useStore} from 'zustand'
import {paymentEntries,paymentTypes,paymentType,detectRecurring,type RecurringAction,type RecurringDecision,type Series} from '@/domain/recurring'
import {money} from '@/domain/ledger/reconcile'
import {RecurringChange} from './RecurringChange'
import {covered,shiftMonth} from '@/domain/cashflow'
import {Chart,shortMonth} from './Chart'
import type {Store} from './Ledger'

export function monthEnd(period:string) {
  return new Date(Date.parse(shiftMonth(period,1)+'-01')-86400000).toISOString().slice(0,10)
}
const types=Object.keys(paymentTypes) as (keyof typeof paymentTypes)[]
const title=(s:Series)=>s.name+(s.plan?' · '+s.plan:'')
type Props={store:Store;initialDate?:string;initialAccount?:string;close:()=>void}
export function Recurring({store,initialDate,initialAccount,close}:Props) {
  const data=useStore(store)
  const [date,setDate]=useState(()=>initialDate??(data.mode==='demo'?'2026-11-30':
    data.rows.reduce((d,r)=>r.postedOn>d?r.postedOn:d,'')))
  const [account,choose]=useState(initialAccount??'')
  const [query,search]=useState('')
  const [view,filter]=useState('Debits')
  const [includeUncertain,setIncludeUncertain]=useState(false)
  const [ignored,includeIgnored]=useState(false)
  const [busy,wait]=useState(false)
  const [error,fail]=useState('')
  const [split,setSplit]=useState('')
  const [message,tell]=useState('')
  const {rows,recurring}=data
  const result=useMemo(()=>detectRecurring({rows,recurring},date),[rows,recurring,date])
  const alias=(s:Series)=>data.accounts.find(a=>a.id===s.account)?.alias
  const credits=view==='Credits'
  const matches=(s:Series)=>(s.rows[0].amountPaise>0)===credits && (!account || s.account===account) &&
    title(s).toLowerCase().includes(query.toLowerCase().trim())
  const dismissed=(d?:RecurringDecision)=>d?.action==='dismiss'
  function showPrice(s:Series,p:Series['prices'][number]) {
    const suppressed=dismissed(p.decision) || (dismissed(s.decision) && p.date<=s.decision!.reviewedThrough)
    return ignored || !suppressed
  }
  const visible=[...result.series,...result.tagged].filter(matches)
  const uncertain=visible.filter(s=>s.issues.length && !dismissed(s.decision)).length
  const series=visible.filter(s=>view==='Price changes'?s.prices.some(p=>showPrice(s,p)):ignored || !dismissed(s.decision))
    .sort((a,b)=>b.prices.length-a.prices.length || title(a).localeCompare(title(b)))
  const overlaps=result.overlaps.filter(o=>view!=='Price changes' && (matches(o.left)||matches(o.right)) && (ignored || !dismissed(o.decision)))
  const month=date.slice(0,7)
  const history=Array.from({length:6},(_,i)=>shiftMonth(month,i-5)).map(period=>{
    const covered=data.batches.some(b=>(!account||account===b.accountId) && String(b.start).slice(0,7)<=period && String(b.end).slice(0,7)>=period)
    return {period,covered,received:0n,payments:{regular:0n,subscription:0n,rent:0n,emi:0n,variable:0n},increases:0n,decreases:0n}
  })
  const months=new Map(history.map(m=>[m.period,m]))
  for(const s of visible) {
    if(dismissed(s.decision)) continue
    for(const {row,type} of paymentEntries(s,includeUncertain)) {
      const point=months.get(row.postedOn.slice(0,7))
      if(!point) continue
      point.covered=true
      if(credits) point.received+=BigInt(row.amountPaise)
      else point.payments[type]-=BigInt(row.amountPaise)
    }
    for(const p of s.prices) {
      const point=months.get(p.date.slice(0,7))
      if(!point || dismissed(p.decision)) continue
      if(p.delta>0) point.increases+=BigInt(p.delta)
      else point.decreases+=BigInt(p.delta)
    }
  }
  const prior=history[4]
  const latest=history[5]
  const participating=new Set(visible.filter(s=>!dismissed(s.decision)).map(s=>s.account))
  const complete=date===monthEnd(month) && [prior.period,month].every(period=>{
    const start=period+'-01',end=shiftMonth(period,1)+'-01'
    return [...participating].every(id=>covered(start,end,data.batches.filter(b=>
      b.accountId===id && String(b.start)<end && String(b.end)>=start)))
  })
  const monthlyTotal=(point:typeof latest)=>credits?point.received:types.reduce((sum,t)=>sum+point.payments[t],0n)
  const subscriptions=latest.payments.subscription
  const total=monthlyTotal(latest)
  const rises=latest.increases
  const prices=view==='Price changes'
  const safe=(n:bigint)=>Number.isSafeInteger(Number(n))?Number(n):null
  const start=history.findIndex(m=>m.covered)
  const totals:[string,bigint][]=credits?[[includeUncertain && uncertain?"Estimated recurring credits":"Recurring credits",latest.received]]:[[includeUncertain && uncertain && !prices?'Estimated recurring expenses':'Recurring expenses',total],['Subscriptions',subscriptions],['Monthly increases',rises],['Potential annual increase',rises*12n]]
  const previous=recurring.at(-1)
  async function save(action:RecurringAction) {
    if(busy) return
    wait(true);fail('');tell('')
    const ok=await data.decideRecurring(data.revision,action)
    if(ok) {
      setSplit('')
      tell('undo' in action?'Change undone.':action.type==='split'?'Plan saved. Each plan needs three consecutive months to appear.':'Updated.')
    } else fail(store.getState().error??'Could not save this decision.')
    wait(false)
  }
  function actions(id:string,type:'series'|'price'|'overlap',effective:string,decision?:RecurringDecision,s?:Series) {
    const what=type==='price'?'price change':type==='series'?'payment':'overlap'
    if(decision && dismissed(decision)) return <button onClick={()=>void save({undo:decision.id})}>Restore {what}</button>
    const ignore=<button onClick={()=>void save({seriesId:id,type,date:effective,action:'dismiss',asOf:date})}>Ignore this {what}</button>
    if(!s) return ignore
    if(credits) return <div className="rec-actions"><button onClick={()=>setSplit(id)}>Split sources</button>{ignore}</div>
    const selected=paymentType(s)
    return <>
      <div className="rec-types" role="group" aria-label="Change payment type">
        <strong>Payment type</strong>
        <div className="rec-actions">{types.map(key=><button key={key} aria-label={paymentTypes[key]} aria-pressed={selected===key}
          onClick={()=>{if(selected!==key) void save({seriesId:id,date:effective,asOf:date,type,action:key})}}>
          {paymentTypes[key]}</button>)}</div>
      </div>
      <div className="rec-actions rec-secondary">
        {!s.categoryOnly && <button onClick={()=>setSplit(id)}>Split plans</button>}
        {ignore}
      </div>
    </>
  }
  return <Screen className="flow recurring" title="rec-title" close={()=>{if(!busy)close()}}>
    <div className="flow-title">
      <div><small>Monthly patterns</small><h2 id="rec-title">Recurring payments</h2></div>
      <button aria-label="Close recurring payments" disabled={busy} onClick={close}>×</button>
    </div>
    <div className="flow-scroll">
      <fieldset disabled={busy}>
        <div className="flow-selectors">
          <label>Service<input type="search" placeholder="Search services" value={query} onChange={e=>search(e.target.value)}/></label>
          <label>Account<select value={account} onChange={e=>choose(e.target.value)}>
            <option value="">All accounts</option>
            {data.accounts.map(a=><option key={a.id} value={a.id}>{a.alias}</option>)}
          </select></label>
          <label>Include payments up to<input type="date" value={date} max="9999-12-31" onChange={e=>{if(e.target.value) {setDate(e.target.value);setSplit('')}}}/></label>
        </div>
        <div className="rec-actions">
          {['Debits','Credits','Price changes'].map(v=><button key={v} aria-pressed={view===v} onClick={()=>filter(v)}>{v}</button>)}
          <label className="rec-check"><input type="checkbox" checked={ignored} onChange={e=>includeIgnored(e.target.checked)}/>Show ignored</label>
        </div>
        <p className="rec-period"><b>1 – {new Date(date+'T00:00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}</b>
          {' · '}Monthly totals use these dates. The graph covers up to six months.</p>
        {!!uncertain && !prices && <label className="rec-check rec-estimate">
          <input type="checkbox" checked={includeUncertain} onChange={e=>setIncludeUncertain(e.target.checked)}/>
          Include all payments from {uncertain} {uncertain===1?'group':'groups'} needing review. Possible duplicates may inflate totals.
        </label>}
        <details className="report-help"><summary>How are these totals calculated?</summary>
          <p>Changes compare posted totals for the selected month through the cutoff with the previous calendar month. The percentage uses the previous total. Missing history is never counted as a drop. Price alerts use a separate two-payment baseline.</p>
          {credits?<p>Credits show money received from the same source in the same account for three consecutive months, within four days of the expected date. We group salary by merchant or salary label. Other credits use the merchant or statement description. Linked transfers, refunds and ignored groups are excluded. Credits never reduce spending.</p>:<><p>Each posted debit counts once. We include monthly matches and payments labeled as rent, EMI, utilities, subscriptions or recurring payments. We exclude ignored payments, linked reversals and split purchases.</p>
          <p>Monthly matches need three consecutive months within four days of the expected date. Category-only entries show posted amounts without predicting a schedule. Selecting a type changes the whole group in this report.</p>
          <p>Subscriptions are part of recurring expenses. Monthly increases add new price rises this month. The yearly estimate repeats those rises 12 times. Price drops appear separately.</p></>}
        </details>
        <div className="flow-metrics">{totals.map(([label,value])=><div className="metric" key={label}>
          <span>{label}</span><strong>{value<=BigInt(Number.MAX_SAFE_INTEGER)?money(Number(value)):'Unavailable'}</strong>
        </div>)}</div>
        {!prices && visible.length>0 && <div className="rec-summary" role="group" aria-label="Monthly change">
          <RecurringChange month={month} credit={credits} complete={complete}
            before={prior.covered && (complete || monthlyTotal(prior)>0n)?monthlyTotal(prior):undefined}
            after={latest.covered && (complete || total>0n)?total:undefined}/>
        </div>}
        {start>=0 && visible.some(s=>(!s.issues.length || includeUncertain) && !dismissed(s.decision) && (!prices||s.prices.length)) &&
          <Chart title={prices?'Monthly price changes':credits?'Recurring credits':'Recurring spending'} stacked={!prices}
            series={credits?['Money received']:prices?['Increases','Decreases']:types.map(t=>paymentTypes[t])}
            points={history.slice(start).map(m=>({period:m.period,label:shortMonth(m.period)+(m.covered?'':' –'),
              values:(credits?[m.received]:prices?[m.increases,m.decreases]:types.map(t=>m.payments[t])).map(n=>m.covered?safe(n):null)}))}/>}
        {overlaps.map(o=><section key={o.id} className="rec-card overlap">
          <strong>Possible overlap · {o.left.name}</strong>
          <p>{alias(o.left)} · {o.left.plan??'Main plan'} and {alias(o.right)} · {o.right.plan??'Main plan'}</p>
          <p>Shared months · {o.months.join(', ')}. Check whether these are distinct plans.</p>
          {actions(o.id,'overlap',o.date,o.decision)}
        </section>)}
        {!series.length && !overlaps.length && <p className="flow-note">{credits?'No recurring credits found. Check for three consecutive months of receipts.':!prices?
          'No matching payments. Check the date, service filter or ledger categories.':'No matching findings.'}</p>}
        <div className="rec-grid">
          {series.map(s=>{
            const last=s.cycles.at(-1)!.row
            const opening=s.cycles[0].row.postedOn
            const hidden=dismissed(s.decision)
            const posted=new Map<string,bigint>()
            for(const row of s.rows) {
              const key=row.postedOn.slice(0,7)
              posted.set(key,(posted.get(key)??0n)+BigInt(Math.abs(row.amountPaise)))
            }
            return <article className="rec-card" key={s.id} aria-label={title(s)}>
              <div className="explorer-head">
                <div><small>{hidden?'Ignored':credits?'Credit':paymentTypes[paymentType(s)]} · {alias(s)}{!!s.issues.length && ' · Needs review'}</small><h3>{title(s)}</h3></div>
                <div><small>{credits?'Latest credit':'Latest payment'}</small><strong className="rec-amount">{money(Math.abs(last.amountPaise))}</strong></div>
              </div>
              <p>{s.categoryOnly?'From category':'Monthly match'} · {s.rows.length} {s.rows.length===1?'payment':'payments'} · {opening} – {last.postedOn}</p>
              {!prices && !hidden && (s.issues.length && !includeUncertain
                ? <div className="rec-change">Review possible duplicates before comparing totals.</div>
                : <RecurringChange month={month} credit={credits} before={posted.get(prior.period)} after={posted.get(month)}/>)}
              <div className="rec-earlier">
                {!prices && (!s.issues.length || includeUncertain) && [...posted].reverse().map(([key,amount])=>{
                  const before=posted.get(shiftMonth(key,-1))
                  return key!==month && before!==undefined && <RecurringChange key={key} month={key} credit={credits} before={before} after={amount}/>
                })}
              </div>
              {actions(s.id,'series',opening,s.decision,s)}
              {s.issues.map(text=><p key={text} className="flow-note">{text}</p>)}
              {!!s.gaps.length && <p className="flow-note">Check gaps · No match around {s.gaps.join(', ')}</p>}
              {paymentType(s)==='variable' && <p>Variable bill · price alerts off</p>}
              {s.prices.filter(p=>showPrice(s,p)).map(p=><div className="rec-rise" key={p.date}>
                <div className="explorer-head"><strong>{dismissed(p.decision)?'Ignored · ':''}{p.sustained?'Repeated':'New'} {p.delta>0?'increase':'decrease'} · {p.date}</strong>
                  {actions(s.id,'price',p.date,p.decision)}</div>
                <p>{money(p.prior)} → {money(p.current)} · {p.delta>0?'+':''}{money(p.delta)} ({(p.bps/100).toFixed(2)}%)</p>
                {p.annual!==null && <p>{p.annual>0?'+':''}{money(p.annual)} per year if the new price continues</p>}
                <details><summary>Price evidence</summary>
                  <p>Baseline from the two earlier payments. A second similar payment marks a repeated change.</p>
                  {p.rows.map(r=><p key={r.id}>{r.postedOn} · {money(Math.abs(r.amountPaise))}</p>)}
                </details>
              </div>)}
              <details className="rec-timeline"><summary>View payment history</summary>
                {s.rows.map(r=>{
                  const cycle=s.cycles.find(c=>c.row.id===r.id)
                  return <div key={r.id}><b>{r.postedOn} · {money(Math.abs(r.amountPaise))}</b>
                    <p>{s.categoryOnly?'Posted':cycle?'Expected '+cycle.expected:'Extra payment'} · {r.source.format==='manual'?'Cash':'Page '+r.source.page+' · line '+r.source.row}</p>
                    <p>{r.description}</p></div>
                })}
              </details>
              {!hidden && split===s.id && <>
                  <form onSubmit={e=>{
                    e.preventDefault()
                    const fields=new FormData(e.currentTarget)
                    const txIds=fields.getAll('entry').map(String)
                    const first=s.rows.find(r=>txIds.includes(r.id))
                    if(!first || txIds.length===s.rows.length) {fail('Select some payments and leave at least one in the current plan.');return}
                    void save({asOf:date,seriesId:s.id,type:'split',date:first.postedOn,action:'split',txIds,plan:String(fields.get('plan'))})
                  }}>
                    <label>Plan name<input name="plan" required maxLength={48} autoComplete="off"/></label>
                    <p>Move selected payments to a separate plan. Each plan needs three consecutive months.</p>
                    {s.rows.map(r=><label className="rec-check" key={r.id}><input type="checkbox" name="entry" value={r.id}/>
                      {r.postedOn} · {money(Math.abs(r.amountPaise))} · {r.description}</label>)}
                    <div className="rec-actions"><button type="button" onClick={()=>setSplit('')}>Cancel</button><button>Save plan</button></div>
                  </form>
              </>}
            </article>
          })}
        </div>
      </fieldset>
    </div>
    <div className="rec-footer">
      {error?<p role="alert">{error}</p>:<p role="status">{message||(credits?'Credits are shown separately from expenses.':'Annual estimates do not change actual spending.')}</p>}
      {previous && <button disabled={busy} onClick={()=>void save({undo:previous.id})}>Undo last change</button>}
    </div>
  </Screen>
}

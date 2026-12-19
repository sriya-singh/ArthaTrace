import {Wallet,ShoppingCart,Layers,Percent,SlidersHorizontal} from 'lucide-react'
import {Screen} from '@/app/Frame'
import {Simulator} from './Simulator'
import {balanceLabel,changeLabel,impactLabel} from './comparison'
import {Chart,shortMonth} from './Chart'
import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {useStore} from 'zustand'
import {cashMonth,explainDelta,periods,shiftMonth,type Fact} from '@/domain/cashflow'
import {money} from '@/domain/ledger/reconcile'
import {parsePaise} from '@/domain/money/parse'
import type {Tx} from '@/domain/ledger/explorer'
import type {Store} from './Ledger'
import {TransactionEditor} from './TransactionEditor'
import {Recurring,monthEnd} from './Recurring'

type Props={store:Store;warnings:Map<string,string[]>}
function monthName(key:string) {
  return new Date(key+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'short',year:'numeric',timeZone:'UTC'})
}
function display(f:Fact,sign=false) {
  if(f.value===null) return '—'
  if(f.unit==='bps') return (f.value/100).toFixed(2)+'%'
  if(f.unit==='count') return String(f.value)
  if(f.unit==='months') return f.value.toFixed(2)+' mo'
  return (sign&&f.value>0?'+':'')+money(f.value)
}
export function Dashboard(props:Props) {
  const navigate=useNavigate()
  const {pathname,state}=useLocation()
  const sim=pathname==='/scenarios'
  const recurring=pathname==='/recurring'
  const open=pathname==='/dashboard' || ((recurring || sim) && state?.fromReport)
  const workspace=useStore(props.store,s=>s.encrypted?'/vault':s.mode==='demo'?'/demo':'/private')
  return <>
    {sim && !open && <Simulator store={props.store} warnings={props.warnings} close={()=>void navigate(state?.returnTo??workspace,{replace:true,state:{workspace}})}/>}
    {open && <Report {...props} close={()=>void navigate(state?.returnTo??workspace,{replace:true,state:{workspace}})}/>}
    {recurring && !open && <Recurring store={props.store} close={()=>void navigate(state?.returnTo??workspace,{replace:true,state:{workspace}})}/>}
  </>
}
function Report({store,warnings,close}:Props & {close:()=>void}) {
  const data=useStore(store)
  const navigate=useNavigate()
  const {pathname,state}=useLocation()
  const [account,choose]=useState('')
  const months=useMemo(()=>periods(data,account),[data,account])
  const [selected,select]=useState(data.mode==='demo'?'2026-11':'')
  const period=months.includes(selected)?selected:months.at(-1)!
  const [baseline,compare]=useState('')
  const earlier=baseline && baseline<period && months.includes(baseline)?baseline:shiftMonth(period,-1)
  const [liquid,setLiquid]=useState('')
  const [focus,inspect]=useState('')
  const [editing,edit]=useState<Tx>()
  let savings:number|undefined,invalid=false
  if(liquid.trim()) {
    try {const value=parsePaise(liquid);if(value<0) invalid=true;else savings=value}
    catch {invalid=true}
  }
  const report=useMemo(()=>{
    try {
      const month=(p:string)=>cashMonth(data,p,account,savings,warnings)
      const current=month(period),previous=month(earlier)
      const delta=explainDelta(previous,current)
      const trend=months.filter(p=>p<=period).slice(-6).map(p=>p===period?current:month(p))
      return {current,previous,delta,trend}
    } catch {return undefined}
  },[data,period,earlier,months,account,savings,warnings])
  const content=()=>{
    if(!report) return <p role="alert">Unable to calculate this period. Check the dates and amount range.</p>
    const {current,previous,delta,trend}=report
    const f=current.facts
    const facts=[...Object.values(f),previous.facts.surplus,delta.change,...delta.lines.flatMap(l=>[l.before,l.after,l.impact]),...trend.map(m=>m.facts.surplus)]
    const target=facts.find(fact=>fact.id===focus)
    const max=Math.max(1,...trend.map(m=>Math.abs(m.facts.surplus.value??0)))
    const card=(fact:Fact)=><button key={fact.id} onClick={()=>inspect(fact.id)} className="metric">
      <span>{fact===f.income?<Wallet/>:fact===f.spending?<ShoppingCart/>:fact===f.surplus?<Layers/>:fact===f.rate?<Percent/>:null}{fact.metric}</span><strong>{display(fact)}</strong>
      {fact.reason && <small>{fact.reason}</small>}
    </button>
    const cell=(fact:Fact,label=display(fact),impact=false)=><button aria-label={fact.metric+' '+fact.period+' '+label}
      className={impact&&fact.value?fact.value<0?'loss':'gain':''} onClick={()=>inspect(fact.id)}>{label}</button>
    const change=delta.change.value
    const before=previous.facts.surplus.value
    const after=f.surplus.value
    const total=change===null?'No comparison':change===0?'No change':
      (change>0?'Improved by ':'Worsened by ')+money(Math.abs(change))
    return <>
      {current.missing?<p className="flow-note">No statement coverage for this month.</p>:
        current.incomplete.length>0 && <p className="flow-note">Partial month · {current.incomplete.join(', ')}. Totals cover recorded entries only.</p>}
      {!!current.unresolved && <button className="flow-note" onClick={()=>inspect(f.unresolved.id)}>
        {current.unresolved} unresolved {current.unresolved===1?'movement':'movements'} excluded from income and spending. Review entries →</button>}
      <div className="flow-metrics primary-metrics">{[f.income,f.spending,f.surplus,f.rate].map(card)}</div>
      <Chart title="Monthly cash flow" series={['Income','Net spending']} points={trend.map(m=>({
        period:m.period,label:shortMonth(m.period)+(m.missing?' –':m.incomplete.length||m.unresolved?' *':''),
        values:[m.facts.income.value,m.facts.spending.value]
      }))}/>
      <div className="flow-grid">
        <section>
          <h3>Surplus comparison</h3>
          <p>Surplus is income minus spending, before investments. Earning more or spending less leaves more money available to save.</p>
          {delta.complete && before!==null && after!==null && change!==null?
            <button className={'balance-summary '+(change<0?'decline':'')} onClick={()=>inspect(delta.change.id)}>
              <strong>{changeLabel(before,after,change)}</strong>
              <span>In {monthName(period)}, {after<0?'spending exceeded income by '+money(-after):
                after>0?'you had '+money(after)+' left before investing':'income matched spending'}.</span>
              <span>View calculation →</span>
            </button>:
            <p className="flow-note">{previous.missing?'No earlier statement for comparison.':
              current.missing?'No comparison available for this month.':
              'Provisional comparison. Missing dates or unresolved transactions can make spending or income look lower. The amounts below cover recorded entries only.'}</p>}
          <div className="flow-comparison surplus-table" tabIndex={0}>
            <table aria-label="Category comparison">
              <thead><tr><th>Category</th><th>{monthName(earlier)}</th><th>{monthName(period)}</th><th>Impact on savings</th></tr></thead>
              <tbody>{delta.lines.map(line=><tr key={line.impact.id}><th scope="row">{line.after.metric}</th>
                <td data-month={monthName(earlier)}>{cell(line.before)}</td>
                <td data-month={monthName(period)}>{cell(line.after)}</td>
                <td>{cell(line.impact,impactLabel(line.impact.value,line.after.id===f.income.id),true)}</td></tr>)}</tbody>
              <tfoot><tr><th scope="row">{delta.complete?'Monthly result':'Recorded result'}</th>
                <td data-month={monthName(earlier)}>{cell(previous.facts.surplus,balanceLabel(before))}</td>
                <td data-month={monthName(period)}>{cell(f.surplus,balanceLabel(after))}</td>
                <td>{cell(delta.change,total,true)}</td></tr></tfoot>
            </table>
          </div>
          <p>Select any amount or change to see the transactions behind it.</p>
        </section>
        <section><h3>Monthly surplus</h3>
          {trend.map(m=><button className="flow-bar" key={m.period} onClick={()=>inspect(m.facts.surplus.id)}>
            <span>{monthName(m.period)}{!m.missing && (m.incomplete.length>0||m.unresolved>0)?' *':''}</span>
            <span className="track"><i style={{width:100*Math.abs(m.facts.surplus.value??0)/max+'%',background:(m.facts.surplus.value??0)<0?'#ffb784':'#86dec5'}}/></span>
            <strong>{display(m.facts.surplus)}</strong>
          </button>)}
          <p>* Partial or unresolved · — No coverage</p>
          <label>Liquid savings ₹<input inputMode="decimal" autoComplete="off" placeholder="Optional" value={liquid} onChange={e=>setLiquid(e.target.value)}/></label>
          {invalid && <p role="alert">Enter a nonnegative INR amount.</p>}
          {card(f.coverage)}
        </section>
      </div>
      <div className="explorer-head"><h3>Other movements and checks</h3>
        <button onClick={()=>void navigate('/recurring',{replace:true,state:{returnTo:state?.returnTo,workspace:state?.workspace,fromReport:true}})}>Recurring payments →</button>
      </div>
      <div className="flow-metrics">{[f.cash,f.contributions,f.withdrawals,f.transfers,f.movement,f.commitments,f.unresolved,f.review,
        ...(f.possibleTransfers.entries.length?[f.possibleTransfers]:[])].map(card)}</div>
      {target && !editing && <Drawer key={target.id} fact={target} store={store} close={()=>inspect('')} edit={edit}/>}
      {editing && <TransactionEditor store={store} row={editing} close={()=>edit(undefined)}/>}
      {pathname==='/recurring' && <Recurring store={store} initialDate={monthEnd(period)} initialAccount={account}
        close={()=>void navigate('/dashboard',{replace:true,state:{returnTo:state?.returnTo,workspace:state?.workspace}})}/>}
    </>
  }
  return <Screen className="flow" title="cash-title" close={close} covered={pathname!=='/dashboard'}>
    <div className="flow-title"><div><small>Actuals · INR</small><h2 id="cash-title">Cash flow</h2></div>
      <button className="shortcut" onClick={()=>void navigate('/scenarios',{replace:true,state:{returnTo:state?.returnTo,workspace:state?.workspace,fromReport:true}})}><SlidersHorizontal size={16}/>What-if simulator →</button>
      <button aria-label="Close dashboard" onClick={close}>×</button></div>
    <div className="flow-scroll">
      <div className="flow-selectors">
        <label>Account<select value={account} onChange={e=>{choose(e.target.value);compare('')}}>
          <option value="">All accounts</option>
          {data.accounts.filter(a=>data.rows.some(r=>r.accountId===a.id)).map(a=><option value={a.id} key={a.id}>{a.alias}</option>)}
        </select></label>
        <label>Month<select value={period} onChange={e=>{select(e.target.value);compare('')}}>
          {months.map(p=><option value={p} key={p}>{monthName(p)}</option>)}
        </select></label>
        <label>Compare with<select value={earlier} onChange={e=>compare(e.target.value)}>
          {[...new Set([...months.filter(p=>p<period),shiftMonth(period,-1)])].map(p=><option value={p} key={p}>{monthName(p)}</option>)}
        </select></label>
      </div>
      
      {pathname==='/scenarios' && <Simulator store={store} warnings={warnings} initial={{account,period,liquid}} close={()=>void navigate('/dashboard',{replace:true,state:{returnTo:state?.returnTo,workspace:state?.workspace}})}/>}
      {content()}
    </div>
  </Screen>
}

function Drawer({fact,store,close,edit}:{fact:Fact;store:Store;close:()=>void;edit:(row:Tx)=>void}) {
  const dialog=useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{const el=dialog.current!;el.showModal();return ()=>el.close()},[])
  const {accounts,batches}=useStore(store)
  const [query,search]=useState('')
  const [limit,more]=useState(30)
  const alias=(id:string)=>accounts.find(a=>a.id===id)?.alias
  const items=fact.entries.filter(({row})=>[alias(row.accountId),row.description,row.merchant,row.category,row.reference,row.postedOn,money(row.amountPaise)]
    .some(v=>v?.toLowerCase().includes(query.trim().toLowerCase())))
  return <dialog className="flow-drawer" ref={dialog} aria-label="Evidence" onCancel={e=>{e.preventDefault();e.stopPropagation();close()}}>
    <div className="flow-title"><div><small>Evidence · {fact.period}</small><h2>{fact.metric}</h2></div>
      <button onClick={close} aria-label="Close evidence">×</button></div>
    <div className="flow-scroll">
      <div className="statement-summary"><strong>{display(fact,true)}</strong>
        <p>{fact.formula}</p><p>{fact.assumptions.accounts} · {fact.formulaVersion} · Revision {fact.revision}</p>
        {fact.reason && <p>{fact.reason}</p>}
        {typeof fact.assumptions.savingsPaise==='number' && <p>Entered savings · {money(fact.assumptions.savingsPaise)}</p>}
        {typeof fact.assumptions.residualPaise==='number' && <p>Unexplained difference · {money(fact.assumptions.residualPaise)}</p>}
      </div>
      <details><summary>Statement coverage</summary>
        {batches.filter(b=>fact.sourceIds.includes(b.id)).map(b=><p key={b.id}>{alias(b.accountId)} · {String(b.start)} – {String(b.end)} · {b.partial?'Partial':String(b.status)}</p>)}
      </details>
      <input type="search" value={query} placeholder="Search merchant, category, date or reference" aria-label="Search evidence" onChange={e=>{search(e.target.value);more(30)}}/>
      <p>{items.length} of {fact.entries.length} source entries · Select an entry to edit</p>
      {items.slice(0,limit).map(({row,amount},i)=><button key={row.id+'-'+i} className="flow-entry" onClick={()=>edit(row)}>
        <span><b>{row.merchant||row.description}</b><br/>{row.postedOn} · {alias(row.accountId)} · {row.category??row.link?.type??'Uncategorized'}
          <br/>{row.source.format==='manual'?'Cash entry':'Page '+row.source.page+' · line '+row.source.row} · Posted {money(row.amountPaise)}</span>
        <strong>{money(amount)}</strong>
      </button>)}
      {items.length>limit && <button onClick={()=>more(limit+30)}>Show more evidence</button>}
    </div>
  </dialog>
}

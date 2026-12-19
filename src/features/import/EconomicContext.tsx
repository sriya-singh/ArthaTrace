import {useMemo,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {useStore} from 'zustand'
import {ArrowRight,SlidersHorizontal} from 'lucide-react'
import {Screen} from '@/app/Frame'
import {feed,releases} from '@/content/releases'
import {benchmarks} from './EconomicPage'
import {periods} from '@/domain/cashflow'
import {money} from '@/domain/ledger/reconcile'
import {defaults,simulate,snapshot,type Inputs} from '@/domain/scenario'
import type {Store} from './Ledger'
import {Simulator} from './Simulator'

function dateLabel(date:string) {
  const month=date.length===7
  return new Date(date+(month?'-01':'')+'T00:00:00Z').toLocaleDateString('en-IN',{
    day:month?undefined:'numeric',month:'short',year:'numeric',timeZone:'UTC'
  })
}
const rates=benchmarks(releases,feed?.rows[0],feed?.fetched)

export function SpendingEstimate({store,warnings}:{store:Store;warnings:Map<string,string[]>}) {
  const data=useStore(store)
  const {pathname,state}=useLocation()
  const navigate=useNavigate()
  const workspace=data.encrypted?'/vault':data.mode==='demo'?'/demo':'/private'
  const returnTo=state?.returnTo??workspace
  const months=useMemo(()=>periods(data,''),[data])
  const [selected,select]=useState('')
  const period=selected || (data.mode==='demo' && months.includes('2026-11')?'2026-11':months.at(-1))
  const [key,choose]=useState('')
  const [value,change]=useState('')
  const [rateId,pickRate]=useState('')
  const selectedRate=rates.find(o=>o.id===rateId)
  const baseline=useMemo(()=>{
    if(!period) return {}
    try {return {base:snapshot(data,period,'',warnings)}}
    catch(error) {return {error:(error as Error).message}}
  },[data,period,warnings])
  const base=baseline.base
  const groups=base?.groups.filter(g=>!g.income && !g.investment && g.total>0)??[]
  const group=groups.find(g=>g.key===key)
  const adjustments:Inputs['adjustments']=group && value.trim()?[{key,mode:'percent',value}]:[]
  let result:ReturnType<typeof simulate>|undefined,problem=''
  if(base && adjustments.length) {
    try {result=simulate(base,{...defaults,adjustments})}
    catch(error) {problem=(error as Error).message}
  }
  const sim=pathname==='/scenarios' && !!period
  const back=()=>void navigate('/spending',{replace:true,state:{workspace,returnTo}})
  return <>
    <Screen className="flow economic" title="context-title" covered={sim}
      close={()=>void navigate(returnTo,{replace:true,state:{workspace}})}>
      <div className="flow-title">
        <div><small>Personal scenario</small><h2 id="context-title">Spending estimate</h2></div>
        <button aria-label="Close spending estimate" onClick={()=>void navigate(returnTo,{replace:true,state:{workspace}})}>×</button>
      </div>
      <div className="flow-scroll">
        <section className="context-card hypothetical">
          <small><SlidersHorizontal size={16}/>Hypothetical · Ledger unchanged</small>
          <h3>What if one expense changed?</h3>
          {!period?<p>Import a statement or add a cash entry to try a spending change.</p>:<>
            <p>Choose your own percentage. It applies once to purchases before refunds, across all accounts. A negative value models a cut.</p>
            <div className="context-fields">
              <label>Starting month<select value={period} onChange={e=>{select(e.target.value);choose('')}}>
                {months.map(m=><option key={m} value={m}>{dateLabel(m)}</option>)}
              </select></label>
              <label>Expense category<select value={key} disabled={!groups.length} onChange={e=>choose(e.target.value)}>
                <option value="">Choose expense</option>
                {groups.map(g=><option key={g.key} value={g.key}>{g.label} · {money(g.total)}</option>)}
              </select></label>
              <label>Assumed change %<input value={value} inputMode="decimal" autoComplete="off" maxLength={80}
                placeholder="Enter a percentage" onChange={e=>{pickRate('');change(e.target.value)}}/></label>
            </div>
            {!!rates.length && <label className="benchmark-picker">Inflation benchmark (optional)
              <select value={rateId} onChange={e=>{
                const rate=rates.find(o=>o.id===e.target.value)
                pickRate(e.target.value)
                change(rate?(rate.bps/100).toFixed(2):'')
              }}>
                <option value="">Use my own percentage</option>
                {rates.map(o=><option key={o.id} value={o.id}>{o.label} · {dateLabel(o.source.period)} · {(o.bps/100).toFixed(2)}%</option>)}
              </select>
            </label>}
            {selectedRate && <p>Using {selectedRate.label} as a one-time price change over a year. This is a hypothetical comparison. Your actual prices may differ. <a href={selectedRate.source.source} target="_blank" rel="noopener noreferrer">View source</a></p>}
            {baseline.error?<p role="alert">{baseline.error}</p>:!groups.length?<p>No categorized expenses. Choose another month or categorize a debit in Transactions.</p>:null}
            {base && (base.partial || base.review>0 || base.unresolved>0) && <p className="flow-note">Partial coverage or unresolved entries may affect this estimate.</p>}
            {problem && <p role="alert">{problem}</p>}
            {result && <div className="context-result" role="status">
              <span>{group?.label} · {money(result.comparisons[0].original)} → {money(result.comparisons[0].simulated)}</span>
              <strong>Monthly surplus · {money(result.original.surplus)} → {money(result.simulated.surplus)}</strong>
            </div>}
            <button className="action" disabled={!result} onClick={()=>void navigate('/scenarios',{replace:true,state:{workspace,returnTo,fromContext:true}})}>
              Open in what-if simulator <ArrowRight size={17}/>
            </button>
          </>}
        </section>
        <p className="context-privacy">Calculations stay on this device.</p>
      </div>
    </Screen>
    {sim && period && <Simulator store={store} warnings={warnings} initial={{account:'',period,liquid:'',adjustments}} close={back}/>}
  </>
}

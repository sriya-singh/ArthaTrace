import {Screen} from '@/app/Frame'
import {useMemo,useState} from 'react'
import {Chart} from './Chart'
import {useStore} from 'zustand'
import {defaults,simulate,snapshot,type Inputs} from '@/domain/scenario'
import {periods} from '@/domain/cashflow'
import {money} from '@/domain/ledger/reconcile'
import type {Store} from './Ledger'

const labels={income:'Income',rent:'Rent',loan:'Selected EMI',spending:'Net spending',surplus:'Surplus',rate:'Surplus rate',
  investing:'Investments',cash:'Cash after investing',shortfall:'Monthly shortfall',runway:'Runway',
  cashChange:'Total cash change',savingsLeft:'Ending savings',deficit:'Uncovered deficit'}
type Key=keyof typeof labels
const monthName=(period:string)=>new Date(period+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'UTC'})
function Calculations({base,result}:{base:ReturnType<typeof snapshot>;result:ReturnType<typeof simulate>}) {
  const s=result.simulated
  const difference=s.spending-base.spending
  return <details className="report-help">
    <summary>How are these numbers calculated?</summary>
    <dl className="sim-math">
      <dt>Income</dt><dd>Income credits in {monthName(base.period)} plus your changes. Transfers and investment withdrawals stay separate.</dd>
      <dt>Net spending</dt><dd>Purchases − linked refunds + changes to expenses</dd>
      <dd>{money(base.purchases)} − {money(base.purchases-base.spending)} {difference<0?'−':'+'} {money(Math.abs(difference))} = {money(s.spending)}</dd>
      <dd>Rent and EMI are included once. Investments are separate.</dd>
      <dt>Surplus</dt><dd>Income − net spending</dd>
      <dd>{money(s.income)} − {money(s.spending)} = {money(s.surplus)}</dd>
      <dt>Surplus rate</dt><dd>{s.income>0?'Surplus ÷ income × 100 = '+format('rate',s.rate):'Unavailable when income is zero.'} Changes are in percentage points (pp).</dd>
      <dt>Cash after investing</dt><dd>Surplus − contributions</dd>
      <dd>{money(s.surplus)} − {money(s.investing)} = {money(s.cash)}</dd>
      <dt>Monthly shortfall and runway</dt><dd>A negative cash balance is the monthly shortfall. Runway is starting savings divided by that shortfall, in months.</dd>
      <dt>Ending savings</dt><dd>Starting savings + monthly cash × {result.months}. If savings run out, the remaining amount is the uncovered deficit.</dd>
      <dt>Difference</dt><dd>Simulated amount minus the original amount. A dash means a value is unavailable.</dd>
    </dl>
  </details>
}
function format(k:Key,v:number|null,diff=false) {
  if(v===null) return '—'
  const sign=diff && v>0?'+':''
  return sign+(k==='rate'?(v/100).toFixed(2)+(diff?' pp':'%'):k==='runway'?v.toFixed(2)+' mo':money(v))
}
export function Simulator({store,warnings,initial,close}:{store:Store;warnings:Map<string,string[]>;initial?:{account:string;period:string;liquid:string;adjustments?:Inputs["adjustments"]};close:()=>void}) {
  const data=useStore(store)
  const [account,choose]=useState(initial?.account??'')
  const months=useMemo(()=>periods(data,account),[data,account])
  const [period,select]=useState(initial?.period??(data.mode==='demo'?'2026-11':months.at(-1)!))
  const [x,set]=useState<Inputs>({...defaults,savings:initial?.liquid??'',adjustments:initial?.adjustments})
  const [id,identify]=useState('')
  const [name,rename]=useState('')
  const [notice,tell]=useState('')
  const [busy,wait]=useState(false)
  const saved=data.scenarios.find(s=>s.id===id)
  const [rebased,rebase]=useState(false)
  const stale=saved?.stale && !rebased
  function reset() {set(defaults);identify('');rename('');tell('');rebase(false)}
  function patch(p:Partial<Inputs>) {set({...x,...p});tell('')}
  const adjustments=x.adjustments??[]
  function adjust(key:string,change:Partial<typeof adjustments[number]>) {
    patch({adjustments:adjustments.map(a=>a.key===key?{...a,...change}:a)})
  }
  const baseline=useMemo(()=>{
    try {return {base:snapshot(data,period,account,warnings)}}
    catch(e) {return {error:(e as Error).message}}
  },[data,period,account,warnings])
  const {base}=baseline
  let result:ReturnType<typeof simulate>|undefined,problem=''
  if(base && !stale) {
    try {result=simulate(base,x)} catch(e) {problem=(e as Error).message}
  }
  function field(k:'months'|'savings'|'rent'|'salary'|'principal'|'term'|'apr',label:string) {
    return <label>{label}<input inputMode="decimal" autoComplete="off" maxLength={80} value={x[k]} onChange={e=>patch({[k]:e.target.value})}/></label>
  }
  function adjustment(k:'salary'|'rent',label:string,original:number) {
    const unit=k==='salary'?'salaryMode':'rentMode'
    const direct=x[unit]==='amount'||(!original && x[k]==='0')
    return <div className="sim-adjust">
      <label>{label}<select aria-label={label+' adjustment'} value={direct?'amount':'percent'} onChange={e=>{
        const amount=e.target.value==='amount'
        patch({[unit]:amount?'amount':'percent',[k]:amount?money(original).replace(/[₹,]/g,''):'0'})
      }}>
        <option value="percent" disabled={!original}>Change %</option>
        <option value="amount">New amount ₹</option>
      </select></label>
      <small>Original {money(original)}</small>
      {direct?<label>New {label.toLowerCase()} ₹<input inputMode="decimal" autoComplete="off" maxLength={80} value={x[k]}
        onChange={e=>patch({[unit]:'amount',[k]:e.target.value})}/></label>:
        <>{field(k,label+' change %')}<input type="range" aria-label={label+' change slider'} min="-100" max="100" value={Number(x[k])||0} onChange={e=>patch({[k]:e.target.value})}/></>}
    </div>
  }
  async function persist(remove=false) {
    if(remove && !confirm('Delete this saved scenario?')) return
    const key=id||crypto.randomUUID()
    wait(true)
    const ok=await data.scenario(data.revision,remove?key:{id:key,name:name.trim(),inputs:x,account,period,revision:data.revision,stale:false})
    wait(false)
    if(!ok) return tell(store.getState().error??'Could not save.')
    if(remove) reset()
    else {identify(key);rebase(false);tell('Scenario saved.')}
  }
  return <Screen className="flow simulator" title="sim-title" close={()=>{if(!busy)close()}}>
    <div className="flow-title"><div><small>Scenario · Ledger unchanged</small><h2 id="sim-title">What-if simulator</h2></div>
      <button aria-label="Close simulator" disabled={busy} onClick={close}>×</button></div>
    <div className="flow-scroll">
      <fieldset disabled={busy}>
        <h3>1 · Choose your starting month</h3>
        <p>Pick a month that reflects your usual budget. We repeat its transactions each month. Changing the month or account resets your draft.</p>
        <div className="flow-selectors">
          <label>Saved scenario<select value={id} onChange={e=>{
            const item=data.scenarios.find(s=>s.id===e.target.value)
            reset()
            if(item) {identify(item.id);rename(item.name);set(item.inputs);choose(item.account);select(item.period)}
          }}><option value="">New scenario</option>{data.scenarios.map(s=><option key={s.id} value={s.id}>{s.name}{s.stale?' · Rebase needed':''}</option>)}</select></label>
          <label>Account<select value={account} onChange={e=>{
            const a=e.target.value;choose(a);reset()
            const available=periods(data,a)
            if(!available.includes(period)) select(available.at(-1)!)
          }}><option value="">All accounts</option>{data.accounts.filter(a=>data.rows.some(r=>r.accountId===a.id)).map(a=><option key={a.id} value={a.id}>{a.alias}</option>)}</select></label>
          <label>Starting month<select value={period} onChange={e=>{select(e.target.value);reset()}}>
            {[...new Set([...months,period])].map(p=><option key={p} value={p}>{monthName(p)}</option>)}
          </select></label>
        </div>
        {saved && <div className="pager"><span>Saved from revision {saved.revision}</span><button onClick={()=>void persist(true)}>Delete scenario</button></div>}
        {baseline.error && <p role="alert" className="flow-note">{baseline.error}</p>}
        {base && (base.partial || base.review>0) && <p role="note" className="flow-note">
          <strong>Estimates may be inaccurate.</strong>{' '}
          {base.partial && 'Partial month. Only available transactions are counted. '}
          {base.review>0 && <>Review inbox · {base.review} {base.review===1?'transaction needs':'transactions need'} review. </>}
          {base.unresolved>0 && <>{base.unresolved} unresolved {base.unresolved===1?'transaction is':'transactions are'} excluded from calculations.</>}
        </p>}
        {stale && <div className="flow-note">The ledger changed. Review the updated month before saving again.
          <button disabled={!base} onClick={()=>{rebase(true);patch({removed:[],replace:'',loan:false});tell('Review commitments and loan assumptions again.')}}>Rebase on current ledger</button></div>}
        {base && !stale && <div className="sim-source">
          {base.ledger.map(group=><details key={group.label}>
            <summary>{group.label} <strong>{money(group.total)}</strong></summary>
            {group.entries.length===0 && <p>No entries this month.</p>}
            {group.entries.map(entry=><div key={entry.id}><span>{entry.date} · {entry.name}</span><b>{money(entry.amount)}</b></div>)}
          </details>)}
        </div>}
        {base && !stale && <div className="flow-grid">
          <section><h3>2 · Try a change</h3>
            <p>Change a percentage or enter a new monthly amount. Results update as you type.</p>
            <div className="sim-fields">{field('months','Duration in months')}{field('savings','Liquid savings ₹')}</div>
            <p>Enter cash you can use today, or leave savings blank if unknown.</p>
            {result && <div className="sim-projection" aria-label="Savings projection" role="group">
              <strong>After {result.months} {result.months===1?'month':'months'}</strong>
              <span>Cash change <b>{format('cashChange',result.simulated.cashChange,true)}</b></span>
              {result.simulated.savingsLeft===null?<span>Enter savings to see the ending balance.</span>:<>
                <span>Ending savings <b>{money(result.simulated.savingsLeft)}</b></span>
                {!!result.simulated.deficit && <span>Uncovered deficit <b>{money(result.simulated.deficit)}</b></span>}
              </>}
            </div>}
            <label className="check"><input type="checkbox" checked={x.pause} onChange={e=>patch({pause:e.target.checked,salary:'0',salaryMode:'percent'})}/>Pause income</label>
            <div className="sim-fields">
              {!x.pause && adjustment('salary',base.salary?'Salary':'Income',base.salary||base.income)}
              {adjustment('rent','Rent',base.rent)}
            </div>
            {!base.salary && <p>No salary category found. Income change applies to all income.</p>}
            <label className="check"><input type="checkbox" checked={x.invest} onChange={e=>patch({invest:e.target.checked})}/>Continue investment contributions</label>
            <label>Add a category<select value="" onChange={e=>{
              const group=base.groups.find(g=>g.key===e.target.value)
              if(group) patch({adjustments:[...adjustments,{key:group.key,mode:group.total?'percent':'amount',value:'0'}]})
            }}>
              <option value="">Choose category or subcategory</option>
              {base.groups.filter(g=>!adjustments.some(a=>a.key===g.key)).map(g=>
                <option key={g.key} value={g.key}>{g.label} · {money(g.total)}</option>)}
            </select></label>
            {adjustments.map(a=>{
              const group=base.groups.find(g=>g.key===a.key)
              const label=group?.label??'Unavailable category'
              return <div className="sim-change" key={a.key}>
                <div><strong>{label} · {money(group?.total??0)}</strong>
                  <button aria-label={'Remove '+label} onClick={()=>patch({adjustments:adjustments.filter(c=>c.key!==a.key)})}>×</button>
                </div>
                <div className="sim-fields">
                  <label>Adjust by<select aria-label={label+' adjustment'} value={a.mode} onChange={e=>adjust(a.key,e.target.value==='amount'?
                    {mode:'amount',value:((group?.total??0)/100).toFixed(2)}:{mode:'percent',value:'0'})}>
                    <option value="percent" disabled={!group?.total}>Change %</option>
                    <option value="amount">New amount ₹</option>
                  </select></label>
                  <label>{a.mode==='percent'?'Change %':'New amount ₹'}<input aria-label={label+(a.mode==='percent'?' change %':' amount ₹')}
                    maxLength={80} autoComplete="off" value={a.value} onChange={e=>adjust(a.key,{value:e.target.value})}/></label>
                </div>
              </div>
            })}
            {!!adjustments.length && <p>Use negative percentages for cuts. Expense changes apply before refunds. Parent categories include their subcategories.</p>}
            <details><summary>Remove recurring payments ({x.removed.length})</summary>
              {!base.lines.some(l=>l.recurring) && <p>No identified commitments for this month.</p>}
              {base.lines.filter(l=>l.recurring).map(l=><label key={l.id} className="check">
                <input type="checkbox" checked={x.removed.includes(l.id)} onChange={e=>patch({removed:e.target.checked?[...x.removed,l.id]:x.removed.filter(i=>i!==l.id)})}/>
                {l.label} · {money(l.amount)}</label>)}
            </details>
            <label className="check"><input type="checkbox" checked={x.loan} onChange={e=>patch({loan:e.target.checked})}/>Simulate a loan</label>
            {x.loan && <>
              <label>Loan payment<select value={x.replace} onChange={e=>patch({replace:e.target.value})}>
                <option value="">Add a new EMI</option>
                {base.lines.filter(l=>l.emi).map(l=><option key={l.id} value={l.id}>Replace {l.label} · {money(l.amount)}</option>)}
              </select></label>
              {field('principal','Outstanding principal ₹')}
              <div className="sim-fields">{field('apr','Annual rate %')}{field('term','Remaining months')}</div>
              <p>Fixed rate and term, no fees. Enter the assumed annual rate directly. Moving from 8% to 9% adds one percentage point.</p>
            </>}
          </section>
          <section><h3>3 · See the impact{(base.partial || base.review>0) && ' · Estimate'}</h3>
            {problem && <p role="alert" className="flow-note">{problem}</p>}
            {result && <>
              <div className="sim-impact" aria-live="polite">
                <span>{result.simulated.cash<0?'Monthly shortfall':'Left each month after investing'}</span>
                <strong>{money(Math.abs(result.simulated.cash))}</strong>
                <span>{result.simulated.cash===result.original.cash?'Same as '+monthName(period):
                  money(Math.abs(result.simulated.cash-result.original.cash))+(result.simulated.cash>result.original.cash?' more':' less')+' cash than '+monthName(period)}</span>
              </div>
              <Calculations base={base} result={result}/>
              <Chart title="Monthly impact" series={['Original','Simulated']}
                points={(['income','spending','surplus','cash'] as const).map((k,i)=>({
                  label:['Income','Spend','Surplus','Cash'][i],values:[result.original[k],result.simulated[k]]
                }))}/>
              <div className="flow-comparison"><table aria-label="Scenario comparison">
                <thead><tr><th>Measure</th><th>Original</th><th>Simulated</th><th>Difference</th></tr></thead>
                <tbody>{(Object.keys(labels) as Key[]).filter(k=>k!=='loan'||x.loan).map(k=>{
                  const a=result.original[k],b=result.simulated[k]
                  return <tr key={k}><td>{labels[k]}{['cashChange','savingsLeft','deficit'].includes(k) && ' · '+result.months+' mo'}</td><td>{format(k,a)}</td><td>{format(k,b)}</td>
                    <td>{format(k,a===null||b===null?null:b-a,true)}</td></tr>
                })}{result.comparisons.map(c=><tr key={c.key}><td>{c.label}</td><td>{money(c.original)}</td>
                  <td>{money(c.simulated)}</td><td>{format('cash',c.delta,true)}</td></tr>)}</tbody>
              </table></div>
              {!result.simulated.shortfall?<p className="statement-summary">No drawdown under these assumptions</p>:
                !x.savings.trim() && <p>Enter liquid savings to calculate runway and deficit.</p>}
              {x.loan && result.months>Number(x.term) && <p className="flow-note">This projection repeats the EMI beyond its remaining term. Shorten the duration to stay within the loan term.</p>}
              <label>Scenario name<input autoComplete="off" maxLength={80} value={name} onChange={e=>rename(e.target.value)}/></label>
              <button className="action" disabled={!name.trim()} onClick={()=>void persist()}>{saved?'Update scenario':'Save scenario'}</button>
            </>}
          </section>
        </div>}
      </fieldset>
    </div>
    <div className="rec-footer"><p role="status">{notice||(data.encrypted?'Saved scenarios stay in this vault.':'Saved scenarios clear on refresh.')}</p>
      <button disabled={busy} onClick={reset}>Reset</button></div>
  </Screen>
}

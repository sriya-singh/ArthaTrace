import {sources,canadaUrl,type Snapshot,type Rates} from '@/domain/inflation'
import {useState} from 'react'
import {ChartSpline,Globe2,ExternalLink,Calculator,ArrowRight} from 'lucide-react'
import {historicalMatch,india,type Release} from '@/domain/economicContext'
import {shiftMonth} from '@/domain/cashflow'
import {money} from '@/domain/ledger/reconcile'
import {parsePaise} from '@/domain/money/parse'

function dateLabel(key:string) {
  const month=key.length===7
  return new Date(key+(month?'-01':'')+'T00:00:00Z').toLocaleDateString('en-IN',{
    day:month?undefined:'numeric',month:'short',year:'numeric',timeZone:'UTC'
  })
}
const percent=(bps:number)=>(bps/100).toFixed(2)+'%'
const indexOf=(r:Release)=>r.geography==='India'?'CPI':r.index
export function benchmarks(records:Release[],row?:Rates,fetched?:string) {
  if(row && fetched){
    const options=(Object.keys(sources) as (keyof typeof sources)[]).flatMap(id=>{
      const [geography,,url]=sources[id]
      const value=row[id]
      return value===null?[]:[{id:String(id),label:geography+(id==='euro'?' HICP':' CPI'),bps:value,
        source:{geography,period:row.period,source:id==='canada'?canadaUrl(fetched):url as string}}]
    })
    options.sort((a,b)=>b.bps-a.bps)
    options.push({id:'food',label:'India food and beverages',bps:row.food,source:options.find(o=>o.id==='india')!.source})
    return options
  }
  const latest=india(records)[0]
  const options=records.filter(r=>r.period===latest?.period).map(r=>({
    id:r.id,label:r.geography+' '+indexOf(r),bps:r.current,source:r
  })).sort((a,b)=>b.bps-a.bps)
  if(latest?.food!==undefined) options.push({id:'food',label:'India food (CFPI)',bps:latest.food,source:latest})
  return options
}

function Trend({events}:{events:{period:string,base:number,current:number,food?:number,prior?:number,previousFood?:number}[]}) {
  const current=events[0]
  const data=Array.from({length:6},(_,i)=>{
    const key=shiftMonth(current.period,i-5)
    const release=events.find(r=>r.base===current.base && r.period===key)
    const next=events.find(r=>r.base===current.base && r.period===shiftMonth(key,1))
    return {key,cpi:release?.current??next?.prior,food:release?.food??next?.previousFood}
  })
  const values=data.flatMap(d=>[d.cpi,d.food]).filter((n):n is number=>n!==undefined)
  const low=Math.floor(Math.min(...values)/100)*100
  const high=Math.max(low+100,Math.ceil(Math.max(...values)/100)*100)
  const x=(i:number)=>46+i*77
  const y=(n:number)=>171-(n-low)*146/(high-low)
  return <figure className="econ-panel" aria-label="India inflation trend">
    <h3><ChartSpline/>India over six months</h3>
    <div className="econ-key"><span>Overall CPI</span><span>Food prices</span></div>
    <svg viewBox="0 0 468 210" role="img" aria-label="Year-on-year inflation in India. Exact values follow the chart.">
      {[0,1,2,3].map(i=>{
        const value=low+(high-low)*i/3
        return <g key={i}><path d={'M40 '+y(value)+'H449'} stroke="var(--line)" strokeDasharray="4 4"/>
          <text x="3" y={y(value)+4}>{Number((value/100).toFixed(1))}%</text></g>
      })}
      {data.map((d,i)=><text key={d.key} x={x(i)} y="198" textAnchor="middle">{dateLabel(d.key).split(' ')[0]}</text>)}
      {(['cpi','food'] as const).map((key,j)=>data.map((d,i)=>{
        const n=d[key],before=data[i-1]?.[key]
        return n===undefined?null:<g key={d.key+key} stroke={j?'#bda6ff':'#77b6ff'}>
          {before!==undefined && <line x1={x(i-1)} x2={x(i)} y1={y(before)} y2={y(n)} strokeWidth="3"/>}
          <circle cx={x(i)} cy={y(n)} r="4" fill="var(--surface)" strokeWidth="3"><title>{dateLabel(d.key)} · {key} {percent(n)}</title></circle>
        </g>
      }))}
    </svg>
    <details><summary>View monthly rates</summary><table><thead><tr><th>Month</th><th>Overall</th><th>Food</th></tr></thead>
      <tbody>{data.map(d=><tr key={d.key}><th>{dateLabel(d.key)}</th><td>{d.cpi===undefined?'—':percent(d.cpi)}</td><td>{d.food===undefined?'—':percent(d.food)}</td></tr>)}</tbody></table></details>
  </figure>
}

function example(input:string,bps:number) {
  try {
    const original=parsePaise(input)
    if(original<0) return
    const total=Number((BigInt(original)*BigInt(10000+bps)+5000n)/10000n)
    if(Number.isSafeInteger(total)) return {total,delta:total-original}
  } catch {return}
}

export function PublicContext({records,feed}:{records:Release[],feed?:Snapshot}) {
  const [month,setMonth]=useState(feed?.rows[0].period??'')
  const row=feed?.rows.find(r=>r.period===month)
  const [amount,edit]=useState('10000')
  const [selection,select]=useState('')
  const events=india(records)
  const event=events[0]
  if(!event && !row) return <p role="status">No reviewed releases are available. Your ledger and simulator remain available independently.</p>
  const past=row?undefined:historicalMatch(event,records)
  const period=row?.period??event.period
  const options=benchmarks(records,row,feed?.fetched)
  const countries=options.filter(o=>o.id!=='food')
  const max=Math.max(1,...countries.map(o=>Math.abs(o.bps)))
  const chosen=options.find(o=>o.id===selection)??options.find(o=>o.id===(row?'india':event.id))!
  const result=example(amount,chosen.bps)
  return <>
    <div className="econ-heading"><h1>Economic context</h1><small>{row?'Downloaded '+dateLabel(feed!.fetched):'Release archive'}</small></div>
    {feed && <label>Comparison month
      <select value={month} onChange={e=>{setMonth(e.target.value);select('')}}>
        {feed.rows.map(r=><option key={r.period} value={r.period}>{dateLabel(r.period)}</option>)}
        {event && <option value="">Release archive ({dateLabel(event.period)})</option>}
      </select>
    </label>}
    <p>How prices changed over one year. Select a rate to try it on a monthly budget below.</p>
    <div className="econ-stats">
      {options.filter(o=>o.source.geography==='India').map(o=><button key={o.id} aria-pressed={o.id===chosen.id} onClick={()=>select(o.id)}>
        <small>{o.id==='food'?(row?'Food and beverages':'Food inflation'):(row?'Overall CPI':'Reported release')} · India</small>
        <strong>{percent(o.bps)}</strong>
        <span>{o.id==='food'?'Food basket':'All items'} · {dateLabel(period)}</span>
      </button>)}
      {past && <article><small>Historical comparison</small><strong>{percent(past.current)}</strong><span>India CPI · {dateLabel(past.period)}</span></article>}
    </div>
    <div className="econ-grid">
      <Trend events={row?feed!.rows.filter(r=>r.period<=period).map(r=>({...r,current:r.india,base:2024})):events}/>
      <figure className="econ-panel" aria-label="Global inflation comparison">
        <h3><Globe2/>Across economies</h3>
        <p>{dateLabel(period)} · Annual inflation</p>
        {countries.map(o=><button className="econ-bar" key={o.id} aria-pressed={o.id===chosen.id} onClick={()=>select(o.id)}>
          {o.source.geography}<span><i style={{width:Math.abs(o.bps)*100/max+'%'}}/></span><b>{percent(o.bps)}</b>
        </button>)}
        {row?.us===null && <p>US annual change unavailable for this month.</p>}
        <p>Price baskets and population coverage vary. The euro area uses HICP and the US uses urban consumer prices.</p>
      </figure>
    </div>
    <section className="econ-panel econ-example">
      <small>Hypothetical spending · Example only</small>
      <h3><Calculator/>What would that mean for a monthly budget?</h3>
      <div className="econ-inputs">
        <label>Monthly budget ₹<input autoComplete="off" inputMode="decimal" maxLength={32} value={amount} onChange={e=>edit(e.target.value)}/></label>
        <label>Use reported rate<select value={chosen.id} onChange={e=>select(e.target.value)}>
          {options.map(o=><option key={o.id} value={o.id}>{o.label} · {percent(o.bps)}</option>)}
        </select></label>
        <ArrowRight/>
        {result?<output><strong>{money(result.total)}</strong>{money(Math.abs(result.delta))} {result.delta<0?'less':'more'} per month</output>:<p role="alert">Enter a valid nonnegative rupee amount.</p>}
      </div>
      <p>If your basket followed {chosen.label} for one year, the same purchases would cost {percent(chosen.bps)} {chosen.bps<0?'less':'more'}. This applies the rate once. It’s an illustration, not a forecast or a currency conversion.</p>
      <p>For your own expenses, open <b>Transactions → Spending estimate</b> and select the same benchmark. No rate is applied automatically.</p>
    </section>
    {past && <section className="econ-note">
      <h3>India then and now</h3>
      <p>Annual inflation {event.direction==='up'?'rose':event.direction==='down'?'fell':'held steady'} in both periods compared with the previous month.
        The index base changed from {past.base} to {event.base}, so raw index levels aren’t directly comparable.</p>
    </section>}
    <section className="econ-panel econ-sources">
      <h3>Sources and methodology</h3>
      {row && <><p>Annual changes from official series. US and Canadian rates compare the index with the same month one year earlier, rounded to one decimal. India uses the food and beverages division, which differs from the archived CFPI. Gaps indicate unavailable data. Published rates can be revised.</p>
        {countries.map(o=><div className="econ-source" key={o.id}>{o.label}
          <a href={o.source.source} target="_blank" rel="noopener noreferrer">{sources[o.id as keyof typeof sources][1]} <ExternalLink size={14}/></a>
        </div>)}</>}
      <p>Archived releases · India’s release-month rates are provisional and previous-month figures are final. Links open the publishers’ websites.</p>
      {records.map(r=><div key={r.id} className="econ-source">
        <div><b>{r.geography} · {indexOf(r)} · {dateLabel(r.period)}</b>
          <details><summary>Source details</summary><p>{r.location}</p><blockquote>“{r.excerpt}”</blockquote>
            <p>{r.limitation} Reviewed {dateLabel(r.reviewed)}</p></details>
        </div>
        <a href={r.source} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
          {r.geography==='India'?'MoSPI':r.publisher} · {dateLabel(r.published)} <ExternalLink size={14}/>
        </a>
      </div>)}
    </section>
  </>
}

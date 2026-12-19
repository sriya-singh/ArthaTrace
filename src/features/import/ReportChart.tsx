import {useState} from 'react'
import {Bar,BarChart,CartesianGrid,ReferenceLine,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {money} from '@/domain/ledger/reconcile'

type Point={label:string;period?:string;values:(number|null)[]}
type Props={title:string;series:string[];points:Point[];stacked?:boolean}
const colors=['#699fff','#ac99f6','#78d8c4','#ffb47e','#e08ebe']
const compact=new Intl.NumberFormat('en-IN',{notation:'compact',maximumFractionDigits:1})
const tick=(value:number)=>'₹'+compact.format(value/100)
const exact=(value:number|null)=>value===null?'—':money(value)

export default function ReportChart({title,series,points,stacked=false}:Props) {
  const [table,showTable]=useState(false)
  if(!points.length) return null
  return <figure className="report-chart" aria-label={title}>
    <figcaption><strong>{title}</strong>
      <button type="button" onClick={()=>showTable(!table)}>{table?'Show graph':'Show values'}</button>
    </figcaption>
    {table?<div className="flow-comparison" tabIndex={0}>
      <table aria-label={title+' values'}>
        <thead><tr><th>{title}</th>{series.map(s=><th key={s}>{s}</th>)}</tr></thead>
        <tbody>{points.map(p=><tr key={p.label}><th scope="row">{p.period??p.label}</th>{series.map((s,i)=><td key={s}>{exact(p.values[i])}</td>)}</tr>)}</tbody>
      </table>
    </div>:<>
      <div className="chart-legend">{series.map((s,i)=><span key={s}><i style={{background:colors[i]}}/>{s}</span>)}</div>
      <ResponsiveContainer width="100%" height={185} minWidth={0}>
        <BarChart data={points} margin={{top:8,right:5,bottom:0,left:0}} barGap={3} barCategoryGap="24%">
          <CartesianGrid vertical={false} stroke="#344157" strokeDasharray="3 3"/>
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{fontSize:11,fill:'#b6c3d8'}} interval={0}/>
          <YAxis width={58} tickFormatter={tick} axisLine={false} tickLine={false} tick={{fontSize:11,fill:'#b6c3d8'}}/>
          <ReferenceLine y={0} stroke="#72839f"/>
          <Tooltip cursor={{fill:'#28354a'}} formatter={v=>money(Number(v))} isAnimationActive={false}
            labelFormatter={label=>points.find(p=>p.label===label)?.period??label}
            contentStyle={{backgroundColor:"#131c29",borderColor:"#455575",borderRadius:10,fontSize:13,padding:8}}/>
          {series.map((s,i)=><Bar key={s} name={s} dataKey={'values['+i+']'} stackId={stacked?'total':undefined} maxBarSize={48} fill={colors[i]} isAnimationActive={false}/>)}
        </BarChart>
      </ResponsiveContainer>
    </>}
  </figure>
}

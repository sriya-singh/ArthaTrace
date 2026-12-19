import {expense,incomeCategory,investmentCategory} from '@/domain/categories'
import {Decimal} from 'decimal.js'
import type {Workspace} from '@/application/repository'
import {allocations,type Tx} from './ledger/explorer'
import {add} from './ledger/reconcile'
import {detectRecurring} from './recurring'

type Data=Pick<Workspace,'revision'|'rows'|'batches'|'accounts'|'recurring'>
type Entry={row:Tx;amount:number}
export type Fact={
  id:string;revision:number;period:string;metric:string;unit:'paise'|'bps'|'months'|'count'
  value:number|null;origin:'calculated';formula:string;formulaVersion:string
  reason?:string;txIds:string[];sourceIds:string[];entries:Entry[];assumptions:Record<string,string|number>
}
export function shiftMonth(period:string,n:number) {
  const [year,month]=period.split('-').map(Number)
  const index=year*12+month-1+n
  return String(Math.floor(index/12)).padStart(4,'0')+'-'+String(index%12+1).padStart(2,'0')
}
export function periods(data:Data,account:string) {
  const dates=data.rows.filter(r=>!account||r.accountId===account).map(r=>r.postedOn.slice(0,7))
  for(const b of data.batches) if(!account||b.accountId===account) {
    const from=String(b.start).slice(0,7),to=String(b.end).slice(0,7)
    if(/^\d{4}-\d\d$/.test(from) && /^\d{4}-\d\d$/.test(to)) dates.push(from,to)
  }
  if(!dates.length) return []
  dates.sort()
  const result:string[]=[]
  for(let p=dates[0];p<=dates.at(-1)!;p=shiftMonth(p,1)) {
    result.push(p)
    if(p==='9999-12') break
  }
  return result
}
function sum(entries:Entry[]) {
  return entries.reduce((n,e)=>add(n,e.amount),0)
}
function signed(rows:Tx[],factor=1) {return rows.map(row=>({row,amount:row.amountPaise*factor}))}
function invert(entries:Entry[]) {return entries.map(e=>({...e,amount:-e.amount}))}
export function covered(start:string,end:string,batches:Data['batches']) {
  let cursor=start
  for(const b of [...batches].sort((a,b)=>String(a.start).localeCompare(String(b.start)))) {
    if(b.partial || b.status==='Mismatch' || b.status==='Partial' || String(b.start)>cursor) return false
    const day=new Date(String(b.end)+'T00:00:00Z')
    day.setUTCDate(day.getUTCDate()+1)
    const next=day.toISOString().slice(0,10)
    if(next>cursor) cursor=next
  }
  return cursor>=end
}

export function cashMonth(data:Data,period:string,account='',savings?:number,warnings?:Map<string,string[]>) {
  const start=period+'-01',end=shiftMonth(period,1)+'-01'
  const accounts=data.accounts.filter(a=>account?a.id===account:data.batches.some(b=>b.accountId===a.id))
  const batches=data.batches.filter(b=>(!account||b.accountId===account) && String(b.start)<end && String(b.end)>=start)
  const rows=data.rows.filter(r=>(!account||r.accountId===account) && r.postedOn>=start && r.postedOn<end)
  const missing=!rows.length && !batches.length
  const incomplete=accounts.filter(a=>!covered(start,end,batches.filter(b=>b.accountId===a.id))).map(a=>a.alias)
  function fact(id:string,metric:string,formula:string,entries:Entry[],value:number|null=sum(entries),
    unit:Fact['unit']='paise',reason?:string,assumptions:Fact['assumptions']={}):Fact {
    return {id:period+'/'+id,period,revision:data.revision,metric,formula,entries,
      origin:'calculated',formulaVersion:'cashflow-v1',unit,value:missing?null:value,
      reason:missing?'No statement coverage':reason,assumptions:{accounts:accounts.map(a=>a.alias).join(', '),...assumptions},
      txIds:[...new Set(entries.map(e=>e.row.id))],sourceIds:batches.map(b=>b.id)}
  }
  const income=signed(rows.filter(r=>!r.link && incomeCategory(r) && r.amountPaise>0))
  const spending:Entry[]=[],commitments:Entry[]=[]
  const confirmed=new Set(data.recurring?.some(d=>d.type==='series')?
    detectRecurring(data,new Date(Date.parse(end)-86400000).toISOString().slice(0,10)).series
      .filter(s=>!s.issues.length && s.decision && s.decision.action!=='dismiss')
      .flatMap(s=>s.cycles.map(c=>c.row.id)):[])
  const categories=new Map<string,Entry[]>()
  for(const row of rows) {
    const refund=row.link?.type==='refund' && row.amountPaise>0
    if(!refund && !(expense(row) && row.amountPaise<0)) continue
    spending.push({row,amount:-row.amountPaise})
    for(const part of allocations(row)) {
      const category=part.category
      const item={row,amount:refund?-part.paise:part.paise}
      if(!categories.has(category)) categories.set(category,[])
      categories.get(category)!.push(item)
      if(confirmed.has(row.id) || /^(rent|emi|debt payments|loan instalments|recurring digital services|subscriptions)$/i.test(category) ||
        (!row.split && ['Rent','Loan instalments','Streaming','Cloud storage'].includes(row.subcategory??''))) commitments.push(item)
    }
  }
  const contributions=signed(rows.filter(r=>!r.link && investmentCategory(r) && r.amountPaise<0),-1)
  const withdrawals=signed(rows.filter(r=>!r.link && investmentCategory(r) && r.amountPaise>0))
  const transfers=signed(rows.filter(r=>r.link && r.link.type!=='refund' && r.classification.confirmed))
  const known=new Set([...income,...spending,...contributions,...withdrawals,...transfers].map(e=>e.row.id))
  const unresolved=signed(rows.filter(r=>!known.has(r.id)))
  const possibleTransfers=unresolved.filter(({row})=>!!row.link ||
    /\b(?:TRANSFER|P2P|IMPS|NEFT|RTGS)\b/i.test(row.description??''))
  const surplus=[...income,...invert(spending)]
  const earned=sum(income),spent=sum(spending),saved=sum(surplus)
  const rate=earned>0?new Decimal(saved).times(10000).div(earned).toDecimalPlaces(0,Decimal.ROUND_HALF_UP).toNumber():null
  if(rate!==null && !Number.isSafeInteger(rate)) throw Error('Rate exceeds safe range')
  const coverage=savings!==undefined && spent>0?new Decimal(savings).div(spent).toDecimalPlaces(2,Decimal.ROUND_HALF_UP).toNumber():null
  const reviews=rows.filter(r=>warnings?.get(r.id)?.length || !known.has(r.id) ||
    ((!r.category || r.category==='Uncategorized') && !r.split && !r.link && !r.classification.confirmed))
  const facts={
    income:fact('income','Income','Classified income credits',income),
    spending:fact('spending','Net spending','Expense debits less linked refunds posted this month',spending),
    surplus:fact('surplus','Surplus before investing','Income − net spending',surplus),
    rate:fact('rate','Surplus rate','Surplus ÷ positive income × 100',surplus,rate,'bps',earned<=0?'No positive income':undefined),
    contributions:fact('invested','Investments','Outgoing investment contributions',contributions),
    cash:fact('cash','Cash after investing','Surplus − investment contributions',[...surplus,...invert(contributions)]),
    commitments:fact('commitments','Commitments paid','Confirmed recurring charges, rent, loans and labeled digital services counted once, net of linked refunds',commitments),
    review:fact('review','To review','Distinct unresolved, uncategorized or flagged entries',signed(reviews),reviews.length,'count'),
    withdrawals:fact('withdrawals','Investment withdrawals','Incoming investment movements',withdrawals),
    transfers:fact('transfers','Internal transfers','Net confirmed transfer and settlement movements',transfers),
    unresolved:fact('unresolved','Unresolved movements','Net of remaining credits and debits, including unconfirmed transfers',unresolved),
    possibleTransfers:fact('possible-transfers','Possible transfers','Subset of unresolved movements with transfer or bank routing markers. Included in unresolved movements once.',possibleTransfers),
    movement:fact('movement','Bank movement','Cash after investing + withdrawals + net transfers + unresolved movements',signed(rows)),
    coverage:fact('coverage','Spending coverage','Liquid savings ÷ positive monthly spending',spending,coverage,'months',
      spent<=0?'No positive spending':savings===undefined?'Enter liquid savings':undefined,savings===undefined?{}:{savingsPaise:savings})
  }
  const category=(name:string)=>fact('category/'+name,name,'Allocated expenses less linked refunds',categories.get(name)??[])
  return {period,account,missing,incomplete,unresolved:unresolved.length,facts,category,names:[...categories.keys()]}
}
export type Month=ReturnType<typeof cashMonth>

export function explainDelta(previous:Month,current:Month) {
  const complete=previous.account===current.account && [previous,current].every(m=>!m.missing && !m.incomplete.length && !m.unresolved)
  const difference=(a:Fact,b:Fact,expense=false):Fact=>{
    const entries=expense?[...a.entries,...invert(b.entries)]:[...invert(a.entries),...b.entries]
    return {...b,id:'delta/'+b.id,metric:b.metric+' impact',period:a.period+' → '+b.period,
      value:a.value===null||b.value===null?null:sum(entries),formula:expense?'Earlier spending − current spending':'Current value − earlier value',
      entries,txIds:[...new Set(entries.map(e=>e.row.id))],sourceIds:[...new Set([...a.sourceIds,...b.sourceIds])]}
  }
  const lines=[{before:previous.facts.income,after:current.facts.income,impact:difference(previous.facts.income,current.facts.income)}]
  for(const name of new Set([...previous.names,...current.names])) {
    const before=previous.category(name),after=current.category(name)
    lines.push({before,after,impact:difference(before,after,true)})
  }
  lines.sort((a,b)=>Math.abs(b.impact.value??0)-Math.abs(a.impact.value??0))
  const change=difference(previous.facts.surplus,current.facts.surplus)
  change.metric='Change in surplus'
  change.formula='Change in income − sum of spending changes'
  const residual=change.value===null?null:add(change.value,-lines.reduce((s,l)=>add(s,l.impact.value??0),0))
  if(residual!==null) change.assumptions.residualPaise=residual
  return {complete,change,lines,residual}
}

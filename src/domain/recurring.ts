import {expense,salaryCategory} from '@/domain/categories'
import {z} from 'zod'
import {Decimal} from 'decimal.js'
import type {Workspace} from '@/application/repository'
import {EditError,type Tx} from './ledger/explorer'
import {normalize} from './merchantNames'

export const algorithm='monthly-v1'
const windowDays=4
const day=86400000
const stamp=(date:string)=>Date.parse(date+'T00:00:00Z')/day
const monthNumber=(date:string)=>Number(date.slice(0,4))*12+Number(date.slice(5,7))-1

export const decisionSchema=z.strictObject({
  id:z.string().min(1),version:z.literal(algorithm),seriesId:z.string().min(1),date:z.iso.date(),
  reviewedThrough:z.iso.date(),
  type:z.enum(['series','price','overlap','split']),
  action:z.enum(['confirm','subscription','dismiss','split','rent','emi','variable','regular']),txIds:z.array(z.string()).min(1),
  plan:z.string().trim().min(1).max(48).optional()
})
export type RecurringDecision=z.infer<typeof decisionSchema>
export type RecurringAction={undo:string}|{
  asOf:string;seriesId:string;type:RecurringDecision['type'];date:string;action:RecurringDecision['action']
  plan?:string;txIds?:string[]
}
type Input=Pick<Workspace,'rows'|'recurring'>
type Cycle={expected:string;row:Tx;cycle:number}
export type Increase={
  date:string;prior:number;current:number;delta:number;annual:number|null;bps:number
  sustained:boolean;rows:Tx[];decision?:RecurringDecision
}
export type Series={
  id:string;service:string;account:string;name:string;plan?:string;rows:Tx[];cycles:Cycle[]
  categoryOnly?:boolean
  issues:string[];gaps:string[];prices:Increase[];decision?:RecurringDecision;variable:boolean
}
export type Overlap={id:string;date:string;left:Series;right:Series;months:string[];decision?:RecurringDecision}

export function expectedDate(anchor:string,offset:number) {
  const date=new Date(anchor+'T00:00:00Z')
  const original=date.getUTCDate()
  date.setUTCMonth(date.getUTCMonth()+offset+1,0)
  date.setUTCDate(Math.min(original,date.getUTCDate()))
  return date.toISOString().slice(0,10)
}

function identity(row:Tx) {
  if(row.link || row.split || !row.amountPaise) return
  const credit=row.amountPaise>0
  if(!credit && !expense(row)) return
  const text=normalize(row.description??'')
  if(/\b(?:ATM|REVERSAL|REVERSED|REFUND|CASH WITHDRAWAL)\b/.test(text)) return
  if(credit) {
    if(/\b(?:SELF TRANSFER|CASH DEPOSIT|CHARGEBACK)\b/.test(text)) return
    const source=text.replace(/\b(?:REF|UTR|TXN|RRN)?\d{5,}\b/g,' ').replace(/\s+/g,' ').trim()
    const name=row.merchant?.trim() || (salaryCategory(row)?'Salary':source)
    const key=normalize(name)
    const specific=key.replace(/\b(?:CR|CREDIT|PAYMENT|TRANSFER|NEFT|UPI|IMPS|ACH|RTGS|INR|P2P|P2M|FROM|REF|UTR|TXN|RRN)\b/g,'')
    if(!/\p{L}{3}/u.test(specific)) return
    return {name,service:'credit:'+(row.merchantId?'merchant:'+row.merchantId:'name:'+key)}
  }
  if(/\bP2P\b/.test(text)) return
  if(/^(GROCERIES|FOOD|DINING|FOOD DELIVERY|TRANSPORT|SHOPPING|FUEL)$/.test(normalize(row.category??''))) return
  const bill=/^(RENT|EMI)$/.test(text) && normalize(row.category??'')===text
  const name=row.merchant?.trim() || (bill?row.category:undefined)
  if(!name || !(bill || row.classification.confirmed || (row.merchantId && ['user_rule','dictionary'].includes(row.classification.via)))) return
  const key=normalize(name)
  if(!key || /^(UPI|POS|IMPS|NEFT|ACH|PAYMENT|PAYTM|PAYU|BILLDESK|RAZORPAY|PHONEPE|CASHFREE|PAYPAL|GOOGLE PAY|GPAY|AMAZON|BHIM|PAYMENT GATEWAY)( |$)/.test(key)) return
  return {name,service:row.merchantId?'merchant:'+row.merchantId:'name:'+key}
}

// The anchor never moves to a shorter month's clamped day.
function schedule(rows:Tx[],asOf:string) {
  const days=rows.map(r=>stamp(r.postedOn))
  const end=stamp(asOf)
  for(let start=0;start<=rows.length-3;start++) {
    const anchor=rows[start].postedOn
    const cycles:Cycle[]=[]
    const gaps:string[]=[]
    let cursor=start,tie=false
    const limit=monthNumber(asOf)-monthNumber(anchor)+1
    for(let cycle=0;cycle<=limit;cycle++) {
      const expected=expectedDate(anchor,cycle)
      const due=stamp(expected)
      if(due>end+windowDays) break
      while(cursor<days.length && days[cursor]<due-windowDays) cursor++
      let best=-1,distance=windowDays+1,tied=false
      for(let j=cursor;j<days.length && days[j]<=due+windowDays;j++) {
        const delta=Math.abs(days[j]-due)
        if(delta<distance) {best=j;distance=delta;tied=false}
        else if(delta===distance) tied=true
      }
      if(best===-1) {
        if(cycles.length<3) break
        if(due+windowDays<=end) gaps.push(expected)
        continue
      }
      tie ||= tied
      cycles.push({expected,row:rows[best],cycle})
      cursor=best+1
    }
    if(cycles.length>=3) return {cycles,gaps,tie}
  }
}

function stable(a:number,b:number) {
  return BigInt(Math.abs(a-b))*100n<=BigInt(b)*2n
}
function increases(cycles:Cycle[]) {
  const results:Increase[]=[]
  for(let i=2;i<cycles.length;i++) {
    const [a,b,c,next]=cycles.slice(i-2,i+2)
    if(c.cycle-a.cycle!==2) continue
    const prior=Number((BigInt(-a.row.amountPaise)+BigInt(-b.row.amountPaise)+1n)/2n)
    const current=-c.row.amountPaise,delta=current-prior
    if(!stable(-a.row.amountPaise,prior) || !stable(-b.row.amountPaise,prior) ||
      Math.abs(delta)<1000 || BigInt(Math.abs(delta))*20n<BigInt(prior)) continue
    const sustained=!!next && next.cycle===c.cycle+1 && Math.sign(-next.row.amountPaise-prior)===Math.sign(delta) && stable(-next.row.amountPaise,current)
    if(next && next.cycle===c.cycle+1 && !sustained) continue
    const bps=new Decimal(delta).times(10000).div(prior).toDecimalPlaces(0,Decimal.ROUND_HALF_UP).toNumber()
    results.push({date:c.row.postedOn,prior,current,delta,bps,sustained,
      annual:Number.isSafeInteger(delta*12)?delta*12:null,
      rows:[a.row,b.row,c.row,...(sustained?[next.row]:[])]})
  }
  return results
}

export const paymentTypes={regular:'Recurring payment',subscription:'Subscription',rent:'Rent',emi:'EMI',variable:'Variable bill'}
function categoryType(row:Tx):keyof typeof paymentTypes|undefined {
  for(const label of [normalize(row.subcategory??''),normalize(row.category??'')]) {
    if(label==='RENT') return 'rent'
    if(['EMI','LOAN INSTALMENTS','LOAN INSTALLMENTS','DEBT PAYMENTS'].includes(label)) return 'emi'
    if(['STREAMING','CLOUD STORAGE','SUBSCRIPTIONS','SUBSCRIPTION','RECURRING DIGITAL SERVICES'].includes(label)) return 'subscription'
    if(['UTILITIES','ELECTRICITY','WATER','INTERNET','VARIABLE BILL','VARIABLE BILLS'].includes(label)) return 'variable'
    if(['RECURRING PAYMENT','RECURRING PAYMENTS'].includes(label)) return 'regular'
  }
}
export function paymentType(s:Series):keyof typeof paymentTypes {
  const action=s.decision?.action
  if(action==='confirm') return 'regular'
  if(action && action!=='dismiss' && action!=='split') return action
  return categoryType(s.cycles.at(-1)!.row)??(s.variable?'variable':'regular')
}

export function paymentEntries(s:Series,includeUncertain=false) {
  if(s.decision?.action==='dismiss' || (s.issues.length && !includeUncertain)) return []
  return s.rows.map(row=>({row,type:s.decision?paymentType(s):categoryType(row)??'regular'}))
}

export function detectRecurring(data:Input,asOf:string) {
  const decisions=data.recurring??[]
  const byTx=new Map<string,RecurringDecision>()
  const saved=new Map<string,RecurringDecision>()
  const key=(id:string,type:string,date:string)=>JSON.stringify([id,type,date])
  for(const d of decisions) {
    if(d.date>asOf) continue
    if(d.type==='split') for(const id of d.txIds) byTx.set(id,d)
    else saved.set(key(d.seriesId,d.type,d.date),d)
  }
  const rows=data.rows.filter(r=>r.postedOn<=asOf)
  const reversed=new Set(rows.flatMap(r=>r.link?.type==='refund'?[r.link.id]:[]))
  const groups=new Map<string,{service:string;name:string;plan?:string;rows:Tx[]}>()
  for(const row of rows) {
    if(reversed.has(row.id)) continue
    const info=identity(row)
    if(!info) continue
    const plan=byTx.get(row.id)?.plan
    const id=JSON.stringify([row.accountId,info.service,normalize(plan??'')])
    if(!groups.has(id)) groups.set(id,{...info,plan,rows:[]})
    groups.get(id)!.rows.push(row)
  }
  const series:Series[]=[]
  for(const [id,group] of groups) {
    const ordered=group.rows.sort((a,b)=>a.postedOn.localeCompare(b.postedOn)||a.id.localeCompare(b.id))
    const matches=schedule(ordered,asOf)
    if(!matches) continue
    const {cycles,gaps,tie}=matches
    const issues:string[]=[]
    if(tie) issues.push('Equally close payments')
    if(ordered.length>cycles.length) issues.push('Extra payments · check duplicates or separate plans')
    const variable=ordered.some(r=>categoryType(r)==='variable')
    const decision=saved.get(key(id,'series',cycles[0].row.postedOn))
    const isVariable=decision?.action==='variable' || (variable && (!decision || decision.action==='dismiss'))
    const prices=ordered[0].amountPaise>0 || isVariable || issues.length?[]:increases(cycles)
    for(const price of prices) price.decision=saved.get(key(id,'price',price.date))
    series.push({...group,id,account:ordered[0].accountId,cycles,gaps,issues,prices,variable,decision})
  }
  const overlaps:Overlap[]=[]
  for(const [i,left] of series.entries()) {
    if(left.rows[0].amountPaise>0 || left.issues.length || left.decision?.action==='dismiss') continue
    for(const right of series.slice(i+1)) {
      if(left.service!==right.service || right.issues.length || right.decision?.action==='dismiss') continue
      const dates=new Set(left.cycles.map(c=>c.expected.slice(0,7)))
      const months=right.cycles.map(c=>c.expected.slice(0,7)).filter(m=>dates.has(m))
      if(months.length<2) continue
      const id=JSON.stringify([left.id,right.id].sort())
      const date=months[0]+'-01'
      overlaps.push({id,date,left,right,months,decision:saved.get(key(id,'overlap',date))})
    }
  }
  // Explicitly labeled payments can be shown without claiming a detected schedule.
  // Reserve every detected row, including ignored and ambiguous ones, to avoid double counting.
  const taken=new Set(series.flatMap(s=>s.rows.map(r=>r.id)))
  const tagged=new Map<string,Series>()
  for(const row of rows) {
    if(taken.has(row.id)||reversed.has(row.id)||row.split||!expense(row)) continue
    const type=categoryType(row)
    if(!type) continue
    const name=row.merchant?.trim()||row.subcategory||row.category!
    const plan=byTx.get(row.id)?.plan
    const service=identity(row)?.service??'category:'+JSON.stringify([type,row.merchantId??normalize(name)])
    const id=JSON.stringify([row.accountId,service,normalize(plan??'')])
    if(!tagged.has(id)) tagged.set(id,{id,service,account:row.accountId,name,plan,categoryOnly:true,
      rows:[],cycles:[],issues:[],gaps:[],prices:[],variable:type==='variable'})
    tagged.get(id)!.rows.push(row)
  }
  for(const group of tagged.values()) {
    group.rows.sort((a,b)=>a.postedOn.localeCompare(b.postedOn)||a.id.localeCompare(b.id))
    group.cycles=group.rows.map((row,cycle)=>({row,cycle,expected:row.postedOn}))
    group.decision=saved.get(key(group.id,'series',group.rows[0].postedOn))
  }
  return {series,tagged:[...tagged.values()],overlaps}
}

export function decideRecurring(w:Workspace,input:RecurringAction) {
  if('undo' in input) {
    const history=w.recurring??[]
    const record=history.find(d=>d.id===input.undo)
    if(!record || (record.type==='split' && history.at(-1)!==record) ||
      history.findLast(d=>d.seriesId===record.seriesId && d.date===record.date && d.type===record.type)!==record)
      throw new EditError('Review history changed.')
    w.recurring=history.filter(d=>d!==record)
    return
  }
  const {series,tagged,overlaps}=detectRecurring(w,z.iso.date().parse(input.asOf))
  const {seriesId,date,action,type}=input
  const group=[...series,...tagged].find(s=>s.id===seriesId)
  if(group && group.rows[0].amountPaise>0 && action!=='dismiss' && action!=='split') throw new EditError('Choose a credit action.')
  const overlap=overlaps.find(o=>o.id===seriesId && o.date===date)
  let rows:Tx[]|undefined
  if(type==='series' && group?.cycles[0].row.postedOn===date) rows=group.rows
  if(type==='price') rows=group?.prices.find(p=>p.date===date)?.rows
  if(type==='overlap' && overlap) rows=[...overlap.left.rows,...overlap.right.rows]
  if(type==='split' && group && input.plan && action==='split') {
    const chosen=new Set(input.txIds)
    rows=group.rows.filter(r=>chosen.has(r.id))
    if(!normalize(input.plan) || normalize(input.plan)===normalize(group.plan??'') || !rows.length ||
      rows.length===group.rows.length || rows.length!==chosen.size || rows[0].postedOn!==date)
      throw new EditError('Choose a different plan name and some of the payments.')
  }
  if(!rows || (type==='split')!==(action==='split') || (action in paymentTypes && type!=='series') ||
    (group?.issues.length && type==='series' && action==='confirm')) throw new EditError('Check this finding again.')
  const record=decisionSchema.parse({id:crypto.randomUUID(),version:algorithm,seriesId,date,type,action,reviewedThrough:input.asOf,
    plan:type==='split'?input.plan:undefined,txIds:rows.map(r=>r.id)})
  ;(w.recurring??=[]).push(record)
}

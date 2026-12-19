import {Decimal} from 'decimal.js'
import {z} from 'zod'
import {cashMonth,shiftMonth} from './cashflow'
import {detectRecurring} from './recurring'
import {parsePaise} from './money/parse'
import {add} from './ledger/reconcile'
import {activeCategories,categoryFields,categoryList,incomeCategory,investmentCategory,salaryCategory} from './categories'
import type {Category} from './merchants'
import type {Tx} from './ledger/explorer'

const D=Decimal.clone({precision:50,rounding:Decimal.ROUND_HALF_UP})
const text=z.string().max(80)
const mode=z.enum(['percent','amount'])
export const settings=z.strictObject({
  adjustments:z.array(z.strictObject({key:z.string(),mode,value:text})).optional(),
  salaryMode:mode.optional(),rentMode:mode.optional(),
  months:text,salary:text,rent:text,pause:z.boolean(),invest:z.boolean(),savings:text,
  removed:z.array(z.string()),loan:z.boolean(),principal:text,apr:text,term:text,replace:z.string()
})
export const scenarioSchema=z.strictObject({id:z.uuid(),name:text.trim().min(1),revision:z.int().nonnegative(),stale:z.boolean(),
  account:z.string(),period:z.string().regex(/^\d{4}-(0[1-9]|1[012])$/),inputs:settings})
export type Scenario=z.infer<typeof scenarioSchema>
export type Inputs=z.infer<typeof settings>
export const defaults:Inputs={months:'3',salary:'0',rent:'0',pause:false,invest:true,savings:'',removed:[],
  loan:false,principal:'',apr:'0',term:'12',replace:''}

type Group={key:string;label:string;parent?:string;total:number;rent:number;salary:boolean;income:boolean;investment:boolean;ids:Set<string>}

function categoryGroups(categories:Category[],entries:{row:Tx;amount:number}[]) {
  const groups=new Map<string,Group>()
  function include(category:string,subcategory?:string,id?:string,paise=0) {
    const parent=JSON.stringify([category])
    const key=subcategory?JSON.stringify([category,subcategory]):parent
    if(subcategory) {
      include(category,undefined,id,paise)
      if(/^rent$/i.test(subcategory)) groups.get(parent)!.rent=add(groups.get(parent)!.rent,paise)
      if(salaryCategory({category,subcategory}) && paise) groups.get(parent)!.salary=true
    }
    const group:Group=groups.get(key)??{key,label:subcategory?category+' / '+subcategory:category,
      parent:subcategory?parent:undefined,total:0,rent:0,ids:new Set(),income:incomeCategory({category}),
      investment:investmentCategory({category}),salary:salaryCategory({category,subcategory})}
    group.total=add(group.total,paise)
    if(/^rent$/i.test(subcategory||category)) group.rent=add(group.rent,paise)
    if(id) group.ids.add(id)
    groups.set(key,group)
  }
  for(const c of activeCategories(categories)) {
    const parent=categories.find(p=>p.id===c.parent)
    include(parent?.name??c.name,parent?c.name:undefined)
  }
  for(const {row,amount} of entries) {
    if(amount<=0) continue
    if(row.split) for(const p of row.split) {
      const fields=categoryFields(p.category,categories)
      include(fields.category!,fields.subcategory,row.id,p.paise)
    }
    else {
      const labels=row.subcategory?row:categoryFields(row.category,categories)
      include(labels.category!,labels.subcategory,row.id,amount)
    }
  }
  return [...groups.values()].sort((a,b)=>Number(!!b.total)-Number(!!a.total)||a.label.localeCompare(b.label))
}

export function snapshot(data:Parameters<typeof cashMonth>[0]&{categories?:Category[]},period:string,account:string,warnings?:Map<string,string[]>) {
  const m=cashMonth(data,period,account,undefined,warnings)
  if(!m.facts.movement.entries.length) throw Error('No transactions for this selection. Choose another month or account.')
  const partial=!!m.incomplete.length
  const review=m.facts.review.entries.length
  const end=new Date(Date.parse(shiftMonth(period,1)+'-01')-86400000).toISOString().slice(0,10)
  const detected=detectRecurring(data,end)
  const recurring=new Set([...detected.series,...detected.tagged].filter(s=>!s.issues.length && s.decision?.action!=='dismiss')
    .flatMap(s=>s.cycles.map(c=>c.row.id)))
  const lines=m.facts.spending.entries.filter(e=>e.amount>0).map(({row,amount})=>{
    const rent=row.split?row.split.filter(p=>/^rent$/i.test(p.category)).reduce((n,p)=>add(n,p.paise),0):
      /^rent$/i.test(row.subcategory||row.category||'')?amount:0
    const emi=!row.split && /^(emi|loan instalments|debt payments)$/i.test(row.subcategory||row.category||'')
    return {id:row.id,label:(row.merchant||row.description||row.category||'Expense')+' · '+row.postedOn,amount,rent,emi,
      recurring:recurring.has(row.id)||m.facts.commitments.txIds.includes(row.id)}
  })
  const salary=m.facts.income.entries.filter(({row})=>salaryCategory(row)).reduce((n,e)=>add(n,e.amount),0)
  const groups=categoryGroups(categoryList(data.categories??[]),[...m.facts.income.entries,...m.facts.spending.entries,...m.facts.contributions.entries])
  const ledger=[m.facts.income,m.facts.spending,m.facts.contributions].map(f=>({
    label:f.metric,total:f.value!,entries:f.entries.map(({row,amount})=>({
      id:row.id,date:row.postedOn,name:row.merchant||row.description||row.category||'Payment',amount
    }))
  }))
  const purchases=lines.reduce((n,l)=>add(n,l.amount),0)
  return {period,account,revision:data.revision,partial,review,unresolved:m.unresolved,lines,groups,ledger,purchases,salary,income:m.facts.income.value!,spending:m.facts.spending.value!,
    investing:m.facts.contributions.value!,rent:lines.reduce((n,l)=>add(n,l.rent),0)}
}
type Base=ReturnType<typeof snapshot>
function rounded(n:Decimal) {
  const v=n.toDecimalPlaces(0).toNumber()
  if(!Number.isSafeInteger(v)) throw Error('Amount exceeds the supported range.')
  return v
}
function duration(v:string) {
  if(!/^[1-9]\d*$/.test(v)||!Number.isSafeInteger(Number(v))) throw Error('Enter a positive whole number of months.')
  return Number(v)
}
function percent(v:string,min:number) {
  if(!/^-?\d+(\.\d+)?$/.test(v)||new D(v).lt(min)) throw Error('Check the percentage. Minimum '+min+'%.')
  return new D(v)
}
function amount(v:string) {
  const p=parsePaise(v)
  if(p<0) throw Error('Use nonnegative amounts.')
  return p
}
export function emi(principal:string,apr:string,term:string) {
  const p=new D(amount(principal)),r=percent(apr,0).div(1200),n=duration(term)
  if(r.isZero()) return rounded(p.div(n))
  const denominator=new D(1).minus(r.plus(1).pow(-n))
  return rounded(denominator.isZero()?p.div(n):p.times(r).div(denominator))
}
export function simulate(base:Base,x:Inputs) {
  const months=duration(x.months),liquid=x.savings.trim()?amount(x.savings):null
  function change(value:string,original:number,unit?:Inputs['salaryMode']) {
    return unit==='amount'?add(amount(value),-original):rounded(percent(value,-100).times(original).div(100))
  }
  const increase=change(x.rent,base.rent,x.rentMode)
  const raise=change(x.salary,base.salary||base.income,x.salaryMode)
  if(x.pause && raise) throw Error('Choose income interruption or a salary change.')
  let income=x.pause?0:add(base.income,raise)
  let investing=x.invest?base.investing:0
  let spending=base.spending,rent=base.rent
  const used=new Set<string>()
  for(const id of x.removed) {
    const l=base.lines.find(l=>l.id===id && l.recurring)
    if(!l || used.has(id)) throw Error('Review the selected recurring payments.')
    if(l.rent && increase) throw Error('Rent cannot be changed and removed together.')
    used.add(id)
    spending=add(spending,-l.amount)
    rent=add(rent,-l.rent)
  }
  spending=add(spending,increase)
  const old=x.loan && x.replace?base.lines.find(l=>l.id===x.replace && l.emi):undefined
  if(x.loan && x.replace && (!old||used.has(x.replace))) throw Error('Choose an existing EMI that is not already removed.')
  const payment=x.loan?emi(x.principal,x.apr,x.term):0
  spending=add(add(spending,-(old?.amount??0)),payment)
  const selected:Group[]=[]
  const comparisons=(x.adjustments??[]).map(change=>{
    const g=base.groups.find(a=>a.key===change.key)
    if(!g) throw Error('Remove the unavailable category and choose another one.')
    if(selected.some(a=>a.key===g.key || a.key===g.parent || a.parent===g.key))
      throw Error('Choose either the parent category or its subcategories.')
    selected.push(g)
    if((g.income && (x.pause || (raise && (g.salary || !base.salary)))) ||
      (g.investment && !x.invest) || (increase && (g.rent || /^rent$/i.test(g.label.split(' / ').at(-1)!))) ||
      [...g.ids].some(id=>used.has(id)||id===old?.id))
      throw Error('Another adjustment already covers '+g.label+'. Remove one of the changes.')
    const next=change.mode==='amount'?amount(change.value):
      rounded(percent(change.value,-100).plus(100).times(g.total).div(100))
    const delta=add(next,-g.total)
    if(g.income) income=add(income,delta)
    else if(g.investment) investing=add(investing,delta)
    else {
      spending=add(spending,delta)
      if(g.rent) rent=add(rent,rounded(new D(g.rent).times(delta).div(g.total)))
      else if(/^rent$/i.test(g.label.split(' / ').at(-1)!)) rent=add(rent,delta)
    }
    return {key:g.key,label:g.label,original:g.total,simulated:next,delta}
  })
  function metrics(income:number,spending:number,investing:number,rent:number,loan:number) {
    const surplus=add(income,-spending),cash=add(surplus,-investing),shortfall=Math.max(0,-cash)
    const cashChange=rounded(new D(cash).times(months))
    const ending=liquid===null?null:add(liquid,cashChange)
    return {income,spending,rent,loan,surplus,investing,cash,shortfall,cashChange,
      savingsLeft:ending===null?null:Math.max(0,ending),
      rate:income>0?rounded(new D(surplus).times(10000).div(income)):null,
      runway:liquid!==null && shortfall?new D(liquid).div(shortfall).toDecimalPlaces(2).toNumber():null,
      deficit:ending===null?null:Math.max(0,-ending)}
  }
  return {original:metrics(base.income,base.spending,base.investing,base.rent,old?.amount??0),
    simulated:metrics(income,spending,investing,add(rent,increase),payment),months,comparisons}
}

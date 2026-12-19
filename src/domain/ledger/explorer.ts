import {categoryList,categoryFields,expense,incomeCategory,investmentCategory} from '../categories'
import { rowSchema, type Workspace } from '@/application/repository'
import { add, checkLedger, money, reconcile, type Totals } from './reconcile'

export type Tx = Workspace['rows'][number]
export type Edit = Pick<Tx,'amountPaise'|'merchant'|'category'|'split'|'link'> & {reason:string}
export type Action = {type:'edit';id:string;values:Edit} | {type:'undo'} | {type:'remove';id:string} |
  {type:'cash';description:string;date:string;amountPaise:number;category:string}
export class EditError extends Error {}
function requireEdit(ok:unknown,message:string):asserts ok {
  if(!ok) throw new EditError(message)
}

export function canPair(row:Tx,other:Tx) {
  return row.accountId!==other.accountId && row.amountPaise===-other.amountPaise &&
    Math.abs(Date.parse(row.postedOn)-Date.parse(other.postedOn))<=3*86400000 &&
    (!other.link || other.link.id===row.id)
}

export function allocations(row:Tx) {
  return row.split ?? [{category:row.category ?? 'Uncategorized',paise:Math.abs(row.amountPaise)}]
}

export function flags(rows:Tx[]) {
  const result = new Map<string,string[]>()
  const groups = new Map<string,Tx[]>()
  const refunds = new Map<string,Tx[]>()
  const byId = new Map(rows.map(r=>[r.id,r]))
  for(const r of rows) {
    const key = r.postedOn+'/'+r.amountPaise
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(r)
    if(r.link?.type==='refund') {
      if(!refunds.has(r.link.id)) refunds.set(r.link.id,[])
      refunds.get(r.link.id)!.push(r)
    }
    result.set(r.id,r.reviewReasons.filter(s=>s!=='Confirm transaction type'))
  }
  for(const group of groups.values()) {
    if(group.some(r=>r.source.format==='manual') && group.some(r=>r.source.format!=='manual'))
      for(const r of group) result.get(r.id)!.push('Possible cash duplicate')
  }
  for(const [id,credits] of refunds) {
    const purchase = byId.get(id)
    if(purchase && credits.reduce((s,r)=>s+BigInt(r.amountPaise),0n)>-BigInt(purchase.amountPaise))
      for(const r of [purchase,...credits]) result.get(r.id)!.push('Over-refunded')
  }
  return result
}

export function impact(w:Pick<Workspace,'rows'|'feedback'|'candidates'>,batchId:string) {
  const removed = w.rows.filter(r=>r.batchId===batchId)
  const ids = new Set(removed.map(r=>r.id))
  const affected = w.rows.filter(r=>r.link && ids.has(r.link.id) && !ids.has(r.id))
  const feedback = w.feedback.filter(f=>ids.has(f.txId))
  return {removed,ids,affected,feedback,models:feedback.length?w.candidates.length:0}
}

function reopen(row:Tx) {
  delete row.link
  delete row.category
  delete row.categoryId
  delete row.subcategory
  row.classification={via:'unknown',confirmed:false}
  row.reviewReasons=['Linked transaction removed']
}

function recheck(w:Workspace,account:string) {
  const batches = w.batches.filter(b=>b.accountId===account && b.format==='pdf')
  if(!batches.length) return
  const rows = w.rows.filter(r=>r.accountId===account).sort((a,b)=>a.postedOn.localeCompare(b.postedOn))
  const combined = checkLedger(rows,batches.map(b=>({start:String(b.start),end:String(b.end)})))
  const mismatches = new Map(combined.differences.map(d=>[rows[d.index!].batchId,d]))
  const grouped = new Map<string,Tx[]>()
  for(const row of rows) {
    if(!grouped.has(row.batchId)) grouped.set(row.batchId,[])
    grouped.get(row.batchId)!.push(row)
  }
  for(const batch of batches) {
    const entries = grouped.get(batch.id) ?? []
    const partial = Number(batch.excluded)>0
    const report = reconcile(entries,partial?{}:(batch.totals as Totals ?? {}))
    const diff = mismatches.get(batch.id) ?? report.differences[0]
    batch.difference = diff ? diff.label+' · '+money(diff.delta) : undefined
    batch.status = diff ? 'Mismatch' : partial ? 'Partial' : report.status
    for(const row of entries) {
      row.reviewReasons=row.reviewReasons.filter(s=>s!=='Balance mismatch')
      if(diff) row.reviewReasons.push('Balance mismatch')
    }
  }
}

function cash(w:Workspace,a:Extract<Action,{type:'cash'}>) {
  requireEdit(a.description.trim() && a.amountPaise && Number.isSafeInteger(a.amountPaise),'Enter details and a nonzero cash amount.')
  const labels=categoryFields(a.category.trim()||(a.amountPaise<0?'Uncategorized':undefined),categoryList(w.categories??[]))
  requireEdit(!incomeCategory(labels) || a.amountPaise>0,'Income must be a credit.')
  let account = w.accounts.find(x=>x.cash)
  if(!account) {
    let alias='Cash'
    for(let n=2;w.accounts.some(x=>x.alias.toLowerCase()===alias.toLowerCase());n++) alias='Cash '+n
    account={id:crypto.randomUUID(),alias,cash:true,currency:'INR'}
    w.accounts.push(account)
  }
  const id=crypto.randomUUID()
  const row=rowSchema.parse({id:crypto.randomUUID(),accountId:account.id,batchId:id,postedOn:a.date,description:a.description.trim(),
    ...labels,currency:'INR',amountPaise:a.amountPaise,
    source:{format:'manual',row:1},classification:{via:'manual',confirmed:true},fingerprint:crypto.randomUUID(),reviewReasons:[]})
  w.batches.push({id,accountId:account.id,start:a.date,end:a.date,count:1,format:'manual',
    fileHash:'manual-'+id,status:'Unavailable',partial:true,createdAt:new Date().toISOString()})
  w.rows.push(row)
}

export function mutate(w:Workspace,action:Action) {
  if(action.type==='cash') return cash(w,action)
  if(action.type==='remove') {
    const batch=w.batches.find(b=>b.id===action.id)
    requireEdit(batch,'Unknown import.')
    const {ids,affected,feedback}=impact(w,action.id)
    affected.forEach(reopen)
    w.rows=w.rows.filter(r=>!ids.has(r.id))
    if(w.recurring) w.recurring=w.recurring.flatMap(d=>{
      const txIds=d.txIds.filter(id=>!ids.has(id))
      return txIds.length?[{...d,txIds}]:[]
    })
    w.batches=w.batches.filter(b=>b.id!==action.id)
    if(feedback.length) {
      w.feedback=w.feedback.filter(f=>!ids.has(f.txId))
      w.candidates=[]
      delete w.activeModelId
    }
    delete w.edits
    recheck(w,batch.accountId)
    return
  }
  const byId=new Map(w.rows.map(r=>[r.id,r]))
  if(action.type==='undo') {
    const before=w.edits?.pop()
    requireEdit(before?.length,'No edits to undo.')
    for(const old of before) {
      const current=byId.get(old.id)
      requireEdit(current,'Transaction no longer exists.')
      if(current.corrections) {
        old.originalPaise=current.originalPaise
        old.corrections=current.corrections
      }
      if(old.amountPaise!==current.amountPaise) old.corrections=[...current.corrections??[],{
        before:current.amountPaise,after:old.amountPaise,reason:'Undo correction',at:new Date().toISOString()}]
    }
    const restored=new Map(before.map(r=>[r.id,r]))
    w.rows=w.rows.map(r=>restored.get(r.id)??r)
    recheck(w,before[0].accountId)
    return
  }
  const row=byId.get(action.id)
  requireEdit(row,'Transaction no longer exists.')
  const {amountPaise,split,link,category,merchant,reason}=action.values
  const categories=categoryList(w.categories??[])
  const labels=categoryFields(category,categories)
  requireEdit(Number.isSafeInteger(amountPaise) && amountPaise,'Enter a nonzero amount.')
  if((!link && incomeCategory(labels)) || link?.type==='refund') requireEdit(amountPaise>0,'Income and refunds must be credits.')
  if(split) {
    requireEdit(!link && amountPaise<0 && split.length>=2 && split.every(s=>s.category.trim() && s.paise>0 && !incomeCategory(categoryFields(s.category,categories)) && !investmentCategory(categoryFields(s.category,categories))),'Enter at least two positive expense allocations with categories.')
    requireEdit(split.reduce((n,s)=>add(n,s.paise),0)===-amountPaise,'Allocations must total '+money(-amountPaise)+'.')
  }
  const before=[structuredClone(row)]
  function remember(tx:Tx) { if(!before.some(r=>r.id===tx.id)) before.push(structuredClone(tx)) }
  if(row.link && row.link.type!=='refund' && row.link.id!==link?.id) {
    const prior=byId.get(row.link.id)
    if(prior) {remember(prior);reopen(prior)}
  }
  if(amountPaise!==row.amountPaise) {
    requireEdit(reason.trim(),'Give a reason for the amount change.')
    row.originalPaise ??=row.amountPaise
    ;(row.corrections??=[]).push({before:row.amountPaise,after:amountPaise,reason:reason.trim(),at:new Date().toISOString()})
  }
  if(row.merchant!==merchant?.trim()) delete row.merchantId
  Object.assign(row,split||link?{category:undefined,categoryId:undefined,subcategory:undefined}:labels)
  Object.assign(row,{amountPaise,merchant:merchant?.trim()||undefined,split:structuredClone(split),link:link && {...link},
    classification:{via:'manual',confirmed:true},
    reviewReasons:[]})
  if(link) {
    const target=link && byId.get(link.id)
    requireEdit(target && target!==row,'Choose a matching transaction.')
    if(link.type==='refund') {
      requireEdit(expense(target) && target.postedOn<=row.postedOn,'Choose an earlier purchase.')
      if(target.split) {
        requireEdit(target.split.some(part=>part.category===category),'Choose an original expense category.')
        row.category=category
      } else row.category=target.category
    } else {
      requireEdit(canPair(row,target),'Choose an opposite amount in another account within three days.')
      requireEdit(!w.rows.some(r=>r.link?.id===target.id && r.link.type==='refund'),'Unlink refunds first.')
      remember(target)
      delete target.categoryId
      delete target.subcategory
      Object.assign(target,{link:{id:row.id,type:link.type},classification:{via:'manual',confirmed:true},reviewReasons:[],split:undefined,category:undefined})
      row.category=undefined
    }
  }
  for(const refund of w.rows.filter(r=>r.link?.type==='refund' && r.link.id===row.id)) {
    requireEdit(expense(row),'Unlink existing refunds first.')
    remember(refund)
    if(!split || !split.some(part=>part.category===refund.category)) refund.category=row.category
    refund.reviewReasons=split && !refund.category?['Mixed purchase · review refund allocation']:[]
  }
  rowSchema.parse(row)
  ;(w.edits??=[]).push(before)
  recheck(w,row.accountId)
}

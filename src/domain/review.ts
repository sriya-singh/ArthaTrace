import type {Feedback,Workspace} from '@/application/repository'
import {incomeCategory} from './categories'
import {paymentFacts,type Evidence} from './classification'
import {EditError,mutate,type Tx} from './ledger/explorer'
import {catalog,classificationEngine,matcher,merchantSchema,names,normalize,plan,type Directory,type Merchant} from './merchants'

export type Decision={id:string;txId:string;merchant:string;categoryId:string;remember:boolean;train:boolean;earlier:boolean}
export type ReviewAction=Decision | {txId:string;skip:boolean} | {withdraw:string}
type Input=Directory & Pick<Workspace,'rows'>
export const reviewable=(r:Tx)=>(!r.category || r.category==='Uncategorized') && !r.split && !r.link && !r.classification.confirmed &&
  r.classification.via!=='manual'
function check(ok:unknown,message:string):asserts ok {if(!ok) throw new EditError(message)}

export function groups(rows:Tx[],evidence:Map<string,Evidence>) {
  const map=new Map<string,Tx[]>()
  for(const row of rows) {
    if(!reviewable(row)) continue
    const key=JSON.stringify([!!row.reviewSkipped,Math.sign(row.amountPaise),evidence.get(row.id)?.name||row.id])
    if(!map.has(key)) map.set(key,[])
    map.get(key)!.push(row)
  }
  return [...map.values()].sort((a,b)=>b.length-a.length)
}

export function reviewPlan(state:Input,d:Decision) {
  const row=state.rows.find(r=>r.id===d.txId)
  check(row && reviewable(row),'This entry has changed. Reopen review.')
  const classify=classificationEngine(state)
  const evidence=classify(row)
  const key=evidence.name
  const {categories,merchants}=catalog(state)
  const category=categories.find(c=>c.id===d.categoryId)
  const parent=categories.find(c=>c.id===category?.parent)
  check(category && !category.archived && !parent?.archived,'Choose an active category.')
  check(!incomeCategory({category:(parent??category).name}) || row.amountPaise>0,'Income must be a credit.')
  const name=d.merchant.trim()
  check(name.length<=80,'Merchant names can contain up to 80 characters.')
  check(key || !(d.remember || d.train || d.earlier),'Only identifiable merchant payments can be reused.')
  check(!d.remember || normalize(name),'Enter a merchant name.')
  check(!d.train || normalize(name),'Enter a merchant name for training.')
  const existing=merchants.find(m=>names(m).some(n=>normalize(n)===normalize(name)) && m.enabled)
  let next:Directory|undefined
  let rule:Merchant|undefined
  let prior:Merchant|undefined
  if(d.remember && key) {
    check(!existing || existing.categoryId===category.id,'This name has a different category. Edit the rule in Merchant Manager or uncheck Remember.')
    const merchant=existing??{id:d.id,name,categoryId:d.categoryId,enabled:true,version:1,train:false,aliases:[]}
    const aliases=names(merchant).some(n=>normalize(n)===key)?merchant.aliases:[...merchant.aliases,key]
    if(!existing || aliases!==merchant.aliases) {
      prior=state.merchants.find(m=>m.id===merchant.id)
      next=plan({mode:state.mode,merchants:state.merchants,categories:state.categories,pending:state.pending},[],{
        type:'save',merchant:{...merchant,aliases},apply:false
      }).next
      rule=next.merchants.find(m=>m.id===merchant.id)
    }
    const probe=classificationEngine(next??state)(row,false)
    check(probe.exact?.merchant.id===merchant.id,'This description cannot safely create that rule. Review aliases or uncheck Remember.')
  }
  const related=d.earlier && key?state.rows.filter(r=>r.id!==row.id && reviewable(r) && !r.reviewSkipped &&
    Math.sign(r.amountPaise)===Math.sign(row.amountPaise) && classify(r,false).name===key):[]
  const before=[row,...related]
  const after=before.map(r=>({...r,merchant:name||undefined,merchantId:rule?.id??existing?.id,
    categoryId:category.id,category:(parent??category).name,subcategory:parent?category.name:undefined,
    reviewSkipped:false,classification:{via:'manual' as const,confirmed:true,feedbackId:d.id}}))
  return {before,after,evidence,next,rule,prior}
}

export function applyReview(w:Workspace,d:ReviewAction,mode:Directory["mode"]="private") {
  if('withdraw' in d) {
    const label=w.feedback.find(f=>f.id===d.withdraw && f.source==='review' && f.train)
    check(label,'This training permission is no longer active.')
    label.train=false
    return
  }
  if('skip' in d) {
    const row=w.rows.find(r=>r.id===d.txId)
    check(row && reviewable(row),'This entry has already been reviewed.')
    ;(w.edits??=[]).push([{...row}])
    row.reviewSkipped=d.skip
    return
  }
  check(d.id && !w.feedback.some(f=>f.id===d.id),'Duplicate decision.')
  const {before,after,evidence,next,rule,prior}=reviewPlan({...w,mode,categories:w.categories??[],pending:w.pending??0},d)
  if(next) Object.assign(w,{merchants:next.merchants,categories:next.categories,pending:next.pending})
  const updated=new Map(after.map(r=>[r.id,r]))
  ;(w.edits??=[]).push(before)
  w.rows=w.rows.map(r=>updated.get(r.id)??r)
  w.feedback.push({id:d.id,txId:d.txId,source:'review',at:new Date().toISOString(),previous:evidence.exact??evidence.choices[0]??evidence.model,
    categoryId:d.categoryId,merchant:normalize(d.merchant),scope:d.earlier?'group':'single',count:after.length,
    remember:d.remember,train:d.train,active:true,rule,prior})
}

export function trainingLabels(feedback:Feedback[]) {
  return feedback.filter(f=>f.source==='review' && f.active===true && f.train===true)
    .map(f=>({id:f.id,merchant:String(f.merchant),categoryId:String(f.categoryId)}))
}

function invalidate(w:Workspace) {
  w.candidates=[]
  delete w.activeModelId
}

// Recompute consent after editor, merchant, removal and undo operations.
export function reconcileFeedback(w:Workspace,previous:Workspace) {
  if(!previous.feedback.length && !w.feedback.length) return
  const rows=new Map(w.rows.map(r=>[r.id,r]))
  for(const f of w.feedback) {
    if(f.source!=='review') continue
    const row=rows.get(f.txId)
    f.active=!!row && row.classification.confirmed && row.classification.feedbackId===f.id &&
      row.categoryId===f.categoryId && normalize(row.merchant??'')===f.merchant && !row.split && !row.link
  }
  const old=trainingLabels(previous.feedback)
  const current=new Set(trainingLabels(w.feedback).map(f=>f.id))
  if(old.some(f=>!current.has(f.id))) invalidate(w)
  if(current.size!==old.length && (current.size || w.pending!==undefined))
    w.pending=Math.max(0,(w.pending??0)+current.size-old.length)
}

export function undoEdit(w:Workspace,mode:Directory["mode"]="private") {
  const before=w.edits?.at(-1)
  const original=before?.[0]
  const current=original && w.rows.find(r=>r.id===original.id)
  const feedback=w.feedback.find(f=>f.source==='review' && f.txId===current?.id && f.id===current?.classification.feedbackId &&
    original?.classification.feedbackId!==f.id)
  mutate(w,{type:'undo'})
  if(!feedback) return
  w.feedback=w.feedback.filter(f=>f.id!==feedback.id)
  if(!feedback.rule) return
  const rule=merchantSchema.parse(feedback.rule)
  const saved=w.merchants.find(m=>m.id===rule.id)
  if(!saved || saved.version!==rule.version) return
  w.merchants=w.merchants.filter(m=>m.id!==rule.id)
  if(feedback.prior) w.merchants.push(merchantSchema.parse(feedback.prior))
  // Imports can run between a review and its undo. Re-evaluate only that rule's
  // automatic assignments against the restored directory.
  const classify=matcher({mode,merchants:w.merchants,categories:w.categories??[]})
  for(const row of w.rows) {
    if(row.classification.ruleId!==rule.id || row.classification.ruleVersion!==rule.version ||
      row.classification.confirmed || row.classification.via!=='user_rule' || row.split || row.link) continue
    delete row.merchant
    delete row.merchantId
    delete row.category
    delete row.categoryId
    delete row.subcategory
    row.classification={via:'unknown',confirmed:false}
    row.category=paymentFacts(row).category
    classify(row)
  }
  w.pending=Math.max(0,(w.pending??0)-1)
  invalidate(w)
}

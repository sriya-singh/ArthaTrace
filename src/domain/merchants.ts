import {roots,categoryList,activeCategories,incomeCategory,investmentCategory} from './categories'
export {roots} from './categories'
import {z} from 'zod'
import {classifier,normalizationVersion,type Prediction} from './classification'
import type {Workspace} from '@/application/repository'
import { EditError,type Tx } from './ledger/explorer'
import {merchantName,normalize,phrases,fuzzy} from './merchantNames'
export {normalize} from './merchantNames'

const label=z.string().trim().min(1).max(80)
export const categorySchema=z.strictObject({id:z.string().min(1),name:label,parent:z.string().optional(),archived:z.boolean()})
export const merchantSchema=z.strictObject({
  id:z.string().min(1),name:label,aliases:z.array(label).max(100),categoryId:z.string().min(1),
  enabled:z.boolean(),train:z.boolean(),version:z.int().positive()
})
export type Merchant=z.infer<typeof merchantSchema>
export type Category=z.infer<typeof categorySchema>
export type Directory={mode?:"demo"|"private"|"locked";merchants:Merchant[],categories:Category[],pending:number}
export type Command=
  | {type:'save',merchant:Merchant,apply:boolean,splitFrom?:string,create?:Category[],selectedIds?:string[],syncCategory?:boolean,addedAliasesOnly?:boolean}
  | {type:'merge',from:string,to:string}
  | {type:'delete'|'reset',id:string}
  | {type:'defaults'}
  | {type:'category',category:Category}
  | {type:'drop',id:string}

export const defaults:Merchant[]=[
  ['stream','Stream Plus','Entertainment/Streaming','StreamPlus'],
  ['cloud','Cloud Box','Other/Cloud storage','CloudBox'],
  ['metro','Metro','Transport/Public transit','Metro Rail'],
  ['basket','Green Basket','Groceries/Supermarket','GreenBasket'],
  ['wheel','City Wheels','Transport/Taxi','CityWheels'],
  ['meals','Meal Express','Food delivery/Meal orders','MealExpress'],
].map(([id,name,categoryId,alias])=>({id:'builtin-'+id,name,categoryId,aliases:[alias],enabled:true,train:false,version:1}))

export function catalog(d:Pick<Directory,'merchants'|'categories'|'mode'>) {
  const categories=categoryList(d.categories)
  const merchants=[...(d.mode==="demo"?defaults:[]).filter(m=>!d.merchants.some(x=>x.id===m.id)),...d.merchants]
  return {merchants,categories,active:activeCategories(categories)}
}
export const isDefault=(id:string)=>defaults.some(m=>m.id===id)
export const names=(m:Merchant)=>[m.name,...m.aliases]
export function path(categories:Category[],id:string) {
  const c=categories.find(x=>x.id===id)
  const parent=categories.find(x=>x.id===c?.parent)
  return parent?parent.name+' / '+c?.name:c?.name??''
}
function assert(ok:unknown,message:string):asserts ok {if(!ok) throw new EditError(message)}
function index(d:Pick<Directory,'merchants'|'categories'|'mode'>) {
  const {merchants,categories}=catalog(d)
  const keys=new Map<string,Merchant>()
  const labels=new Set<string>()
  const ids=new Set<string>()
  for(const c of categories) {
    const key=normalize(c.name)
    const builtInIncome=c.id==='Income'||c.id.startsWith('Income/')
    assert(key && (builtInIncome || !labels.has(key)) && !ids.has(c.id),'Choose a unique category name.')
    if(c.parent) assert(categories.some(p=>p.id===c.parent && !p.parent),'Choose a top-level category.')
    if(!builtInIncome) labels.add(key)
    ids.add(c.id)
  }
  ids.clear()
  for(const m of merchants) {
    assert(!ids.has(m.id),'Duplicate merchant ID.')
    ids.add(m.id)
    assert(categories.some(c=>c.id===m.categoryId),'Choose a category.')
    const local=new Set<string>()
    for(const name of names(m)) {
      const key=normalize(name)
      assert(key && !local.has(key),'Remove empty or repeated names and aliases.')
      local.add(key)
      if(!m.enabled) continue
      const prior=keys.get(key)
      // Defaults precede user entries in catalog. Only an untouched default may be shadowed.
      assert(!prior || (isDefault(prior.id) && !d.merchants.some(x=>x.id===prior.id) &&
        d.merchants.some(x=>x.id===m.id)),'“'+name+'” already matches '+prior?.name+'. Edit or disable that rule first.')
      keys.set(key,m)
    }
  }
  return keys
}
function eligible(row:Tx) {
  return row.amountPaise!==0 && !row.classification.confirmed && row.classification.via!=='manual' &&
    !row.link && !row.split && (!investmentCategory(row) || row.classification.via==='user_rule')
}
export type Suggestion={name:string,aliases:string[],count:number,examples:Tx[]}
export function suggestions(rows:Tx[],merchants:Merchant[],query='') {
  const saved=new Set(merchants.flatMap(m=>names(m).map(normalize)))
  const candidates:{row:Tx,name:string}[]=[]
  for(const row of rows) {
    if(row.amountPaise>0 || !eligible(row) || row.source.format!=='pdf' || row.merchant || !row.description ||
      saved.has(normalize(row.description))) continue
    const name=merchantName(row.description)?.name
    if(name && !saved.has(name)) candidates.push({row,name})
  }
  const selected=fuzzy(candidates,query,c=>[c.row.description,c.name])
  const frequency=new Map<string,number>()
  const exact=new Map<string,number>()
  for(const {name} of selected) {
    exact.set(name,(exact.get(name)??0)+1)
    for(const key of phrases(name)) frequency.set(key,(frequency.get(key)??0)+1)
  }
  const groups=new Map<string,Suggestion>()
  for(const {row,name} of selected) {
    // Prefer an entire repeated name, then the longest shared phrase.
    const key=exact.get(name)!>=2 ? name : [...phrases(name)]
      .filter(k=>frequency.get(k)!>=2 && !saved.has(k))
      .sort((a,b)=>b.split(' ').length-a.split(' ').length || frequency.get(b)!-frequency.get(a)! || b.length-a.length)[0]??name
    const group=groups.get(key)??{name:key,count:0,examples:[] as Tx[],aliases:[] as string[]}
    group.count++
    if(name!==key && !group.aliases.includes(name)) group.aliases.push(name)
    if(group.examples.length<3) group.examples.push(row)
    groups.set(key,group)
  }
  return [...groups.values()].filter(g=>g.count>=2 || normalize(query))
    .sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name))
}
export function classificationEngine(d:Pick<Directory,'merchants'|'categories'|'mode'>,predict?:Prediction) {
  const keys=index(d)
  const archived=new Set(d.categories.filter(c=>c.archived).map(c=>c.id))
  for(const [name,m] of keys) {
    const parent=d.categories.find(c=>c.id===m.categoryId)?.parent
    if(archived.has(m.categoryId) || (parent && archived.has(parent))) keys.delete(name)
  }
  const users=new Set(d.merchants.map(m=>m.id))
  const {categories}=catalog(d)
  const credits=new Map<string,Merchant>()
  for(const [key,merchant] of keys) {
    const c=categories.find(c=>c.id===merchant.categoryId)!
    const parent=categories.find(p=>p.id===c.parent)??c
    if(incomeCategory({category:parent.name})) {
      credits.set(key,merchant)
      keys.delete(key)
    }
  }
  const credit=classifier(credits,users)
  const debit=classifier(keys,users,predict)
  return (row:Tx,suggest=true)=>(row.amountPaise>0?credit:debit)(row,suggest)
}
export function matcher(d:Pick<Directory,'merchants'|'categories'|'mode'>) {
  const classify=classificationEngine(d)
  const {categories}=catalog(d)
  return (row:Tx,only?:string,selected=false)=>{
    if(!selected && !eligible(row)) return false
    const evidence=selected?undefined:classify(row,false)
    const m=selected ? d.merchants.find(rule=>rule.id===only) : evidence?.exact?.merchant
    if(!m || (only && m.id!==only)) return false
    const c=categories.find(x=>x.id===m.categoryId)!
    const parent=categories.find(x=>x.id===c.parent)
    if(c.archived || parent?.archived) return false
    if(selected && incomeCategory({category:(parent??c).name}))
      assert(row.amountPaise>0,'Select only credits for an income category.')
    if(!selected && row.classification.ruleId===m.id && row.classification.ruleVersion===m.version && row.merchant===m.name &&
        row.category===(parent??c).name && row.categoryId===c.id) return false
    if(!selected && incomeCategory({category:(parent??c).name}) !== (row.amountPaise>0)) return false
    row.merchant=m.name
    row.merchantId=m.id
    row.category=(parent??c).name
    row.categoryId=c.id
    row.subcategory=parent?c.name:undefined
    row.classification={via:selected?'manual':d.merchants.some(x=>x.id===m.id)?'user_rule':'dictionary',confirmed:selected,
      ruleId:m.id,ruleVersion:m.version,...(evidence?{normalizationVersion,channel:evidence.channel,matchedAlias:evidence.exact?.alias}:{})}
    return true
  }
}
function detach(row:Tx,id:string,refunded:Set<string>):Tx {
  if(row.merchantId!==id && row.classification.ruleId!==id) return row
  const copy={...row}
  delete copy.merchant
  delete copy.merchantId
  if(copy.classification.ruleId===id) {
    delete copy.category
    delete copy.categoryId
    delete copy.subcategory
    copy.classification={via:'unknown',confirmed:false}
    if(refunded.has(row.id)) copy.category='Uncategorized'
  }
  return copy
}

export function plan(d:Directory,rows:Tx[],cmd:Command,history:Tx[][]=[]) {
  const next:Directory={...(d.mode==='demo'?{mode:d.mode}:{}),merchants:[...d.merchants],categories:[...d.categories],pending:d.pending+1}
  const {merchants,categories}=catalog(d)
  function find(id:string) {
    const m=merchants.find(x=>x.id===id)
    assert(m,'Merchant no longer exists.')
    return m
  }
  function remove(id:string) {next.merchants=next.merchants.filter(x=>x.id!==id)}
  function put(m:Merchant) {
    const current=merchants.find(x=>x.id===m.id)
    const parsed=merchantSchema.safeParse({...m,version:(current?.version??0)+1})
    assert(parsed.success,'Enter a name and category. Keep each name under 81 characters and use at most 100 aliases.')
    remove(m.id)
    next.merchants.push(parsed.data)
  }
  if(cmd.type==='save') {
    for(const input of cmd.create??[]) {
      const c=categorySchema.parse(input)
      assert(!categories.some(x=>normalize(x.name)===normalize(c.name)),'Choose a unique category name.')
      assert(!c.archived && ![...roots,...next.categories].some(x=>x.id===c.id),'Choose a new category.')
      next.categories.push(c)
    }
    if(cmd.splitFrom) {
      const from=find(cmd.splitFrom)
      const moved=from.aliases.filter(a=>normalize(a)===normalize(cmd.merchant.name))
      assert(moved.length===1 && !merchants.some(m=>m.id===cmd.merchant.id),'Choose an alias to split into a new merchant.')
      put({...from,aliases:from.aliases.filter(a=>!moved.includes(a))})
    }
    put(cmd.merchant)
  } else if(cmd.type==='merge') {
    const from=find(cmd.from),to=find(cmd.to)
    assert(from.id!==to.id,'Choose a different merchant.')
    const aliases=new Map(names(to).map(a=>[normalize(a),a]))
    for(const a of names(from)) aliases.set(normalize(a),a)
    aliases.delete(normalize(to.name))
    put({...to,aliases:[...aliases.values()]})
    if(isDefault(from.id)) put({...from,enabled:false})
    else remove(from.id)
  } else if(cmd.type==='delete' || cmd.type==='reset') {
    find(cmd.id)
    assert(isDefault(cmd.id)===(cmd.type==='reset'),'Built-in merchants can only be reset.')
    remove(cmd.id)
  } else if(cmd.type==='defaults') next.merchants=next.merchants.filter(m=>!isDefault(m.id))
  else if(cmd.type==='category') {
    const parsed=categorySchema.safeParse(cmd.category)
    assert(parsed.success,'Enter a category name up to 80 characters.')
    const c=parsed.data
    const existing=categories.find(x=>x.id===c.id)
    assert(existing || !categories.some(x=>normalize(x.name)===normalize(c.name)),'Choose a unique category name.')
    assert(!roots.some(x=>x.id===c.id),'Built-in categories are read-only.')
    assert(!existing || (existing.name===c.name && existing.parent===c.parent),'Archive this category before replacing it.')
    next.categories=[...next.categories.filter(x=>x.id!==c.id),c]
  } else if(cmd.type==='drop') {
    const c=d.categories.find(x=>x.id===cmd.id)
    assert(c,'Only custom categories can be deleted.')
    const used=(r:Tx)=>r.categoryId===c.id || [r.category,r.subcategory,...(r.split??[]).map(a=>a.category)].some(n=>n && normalize(n)===normalize(c.name))
    assert(!merchants.some(m=>m.categoryId===c.id) && !categories.some(x=>x.parent===c.id) &&
      !rows.some(used) && !history.some(entries=>entries.some(used)),'Category in use. Archive it to preserve existing labels.')
    next.categories=next.categories.filter(x=>x.id!==c.id)
  }
  const match=matcher(next)
  const affected:Tx[]=[]
  if(cmd.type==='delete') {
    const refunded=new Set(rows.flatMap(r=>r.link?.type==='refund'?[r.link.id]:[]))
    const cleared=new Set<string>()
    for(const row of rows) {
      const updated=detach(row,cmd.id,refunded)
      if(row.category && !updated.category) cleared.add(row.id)
      if(updated!==row) affected.push(updated)
    }
    for(const row of rows) {
      if(row.link?.type==='refund' && cleared.has(row.link.id) && row.category)
        affected.push({...row,category:undefined})
    }
  }
  if(cmd.type==='save' && (cmd.apply || cmd.syncCategory)) {
    const ids=cmd.selectedIds && new Set(cmd.selectedIds)
    const saved=next.merchants.find(m=>m.id===cmd.merchant.id)!
    const prior=merchants.find(m=>m.id===saved.id)
    const existingNames=new Set(prior?names(prior).map(normalize):[])
    const addedAliases=cmd.addedAliasesOnly?new Set(saved.aliases.map(normalize).filter(n=>!existingNames.has(n))):undefined
    const refunded=new Set(rows.flatMap(r=>r.link?.type==='refund'?[r.link.id]:[]))
    assert(!cmd.apply || ids?.size || cmd.merchant.enabled,'Enable future matching before applying a rule.')
    let selectedCount=0
    for(const row of rows) {
      const selected=ids?.has(row.id)
      const sync=cmd.syncCategory && row.merchantId===saved.id && row.categoryId!==saved.categoryId && !row.link && !row.split
      if(!selected && !sync && (ids || !cmd.apply)) continue
      const copy={...row}
      if(selected && (row.split || row.link)) {
        copy.merchant=saved.name
        copy.merchantId=saved.id
        if(row.classification.ruleId!==saved.id) copy.classification={via:'manual',confirmed:true}
      } else if(!match(copy,saved.id,!!selected || !!sync)) continue
      if(addedAliases) {
        const alias=copy.classification.matchedAlias
        if(row.merchant || typeof alias!=='string' || !addedAliases.has(alias)) continue
      }
      if(sync && !selected && !row.classification.confirmed && row.classification.via==='user_rule')
        copy.classification={...copy.classification,via:'user_rule',confirmed:false}
      if(refunded.has(row.id)) assert(!investmentCategory(copy) && !incomeCategory(copy),'Unlink refunds before changing this purchase.')
      if(selected) selectedCount++
      affected.push(copy)
    }
    assert(!ids || (ids.size>0 && selectedCount===ids.size),'Selection changed. Check the payments again.')
    const updates=new Map(affected.map(r=>[r.id,r]))
    for(const row of rows) {
      if(row.link?.type!=='refund') continue
      const purchase=updates.get(row.link.id)
      if(!purchase || purchase.split || purchase.category===row.category) continue
      const refund=updates.get(row.id)??{...row}
      refund.category=purchase.category
      if(!updates.has(row.id)) affected.push(refund)
    }
  }
  return {next,affected}
}
export function applyCommand(w:Workspace,cmd:Command,mode:Directory["mode"]="private") {
  const {next,affected}=plan({mode,merchants:w.merchants,categories:w.categories??[],pending:w.pending??0},w.rows,cmd,w.edits)
  Object.assign(w,{merchants:next.merchants,categories:next.categories,pending:next.pending})
  // Undoing an unrelated ledger edit must never resurrect a deleted rule.
  if(cmd.type==='delete' && w.edits) {
    const refunded=new Set([...w.rows,...w.edits.flat()].flatMap(r=>r.link?.type==='refund'?[r.link.id]:[]))
    w.edits=w.edits.map(group=>group.map(row=>detach(row,cmd.id,refunded)))
  }
  if(affected.length) {
    const updates=new Map(affected.map(r=>[r.id,r]))
    if(cmd.type!=='delete') (w.edits??=[]).push(w.rows.filter(r=>updates.has(r.id)))
    w.rows=w.rows.map(r=>updates.get(r.id)??r)
  }
}

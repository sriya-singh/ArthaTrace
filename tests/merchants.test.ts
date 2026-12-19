import {test,expect} from 'vitest'
import {memoryRepository} from '@/adapters/storage/memory'
import {catalog,matcher,normalize,plan,type Directory,type Merchant} from '@/domain/merchants'
import {type Tx} from '@/domain/ledger/explorer'

const d:Directory={mode:"demo",categories:[],merchants:[],pending:0}
const market:Merchant={id:'one',version:1,name:'Shree Balaji Supermarket',aliases:['BALAJI STORE'],enabled:true,train:true,categoryId:'Groceries'}
function row(id:string,confirmed=false):Tx {
  return {id,batchId:id,accountId:'a',amountPaise:-10000,currency:'INR',description:'  balaji-store ',
    postedOn:'2026-10-20',source:{format:'pdf',page:1,row:1},classification:{via:confirmed?'manual':'unknown',confirmed},
    category:confirmed?'Personal':undefined,fingerprint:id,reviewReasons:['Check category']}
}
test('exact future matching, retrospective scope, confirmed labels, undo and disable',async()=>{
  const repo=memoryRepository([{id:'a',alias:'Synthetic',currency:'INR'}])
  const post=(rev:number,id:string,confirmed=false)=>repo.commitBatch(rev,{id,accountId:'a'},[row(id,confirmed)])
  await post(0,'old')
  await post(1,'protected',true)
  await repo.saveMerchant(2,market)
  await post(3,'future')
  const w=await repo.load()
  expect(w.rows[0].merchant).toBeUndefined()
  expect(w.rows[2]).toMatchObject({merchant:market.name,category:'Groceries',classification:{via:'user_rule',confirmed:false}})
  expect(w.pending).toBe(1)
  await repo.manage(4,{type:'save',merchant:market,apply:true})
  expect((await repo.load()).rows.map(r=>r.category)).toEqual(['Groceries','Personal','Groceries'])
  await repo.change(5,{type:'undo'})
  expect((await repo.load()).rows[0].merchant).toBeUndefined()
  await repo.saveMerchant(6,{...market,enabled:false})
  await post(7,'next')
  expect((await repo.load()).rows[3].merchant).toBeUndefined()
})
test('normalized collisions fail regardless of insertion order',()=>{
  const collision={...market,id:'2',name:'Other shop',aliases:['ＢＡＬＡＪＩ  Store']}
  expect(normalize('Ａ-Shop 12')).toBe('A SHOP 12')
  for(const merchants of [[market,collision],[collision,market]])
    expect(()=>matcher({...d,merchants})).toThrow('already matches')
})
test('split and merge transfer aliases atomically, defaults are immutable',()=>{
  const newShop={...market,id:'two',name:'Balaji Store',aliases:[],categoryId:'Shopping'}
  const split=plan({...d,merchants:[market]},[],{type:'save',merchant:newShop,splitFrom:market.id,apply:false}).next
  const tx=row('test')
  matcher(split)(tx)
  expect(tx.category).toBe('Shopping')
  const merged=plan(split,[],{type:'merge',from:'two',to:'one'}).next
  matcher(merged)(tx)
  expect(tx.category).toBe('Groceries')
  const built=catalog(d).merchants[0]
  const override=plan(d,[],{type:'save',merchant:{...built,enabled:false},apply:false}).next
  expect(catalog(override).merchants.find(m=>m.id===built.id)?.enabled).toBe(false)
  expect(catalog(plan(override,[],{type:'defaults'}).next).merchants).toEqual(catalog(d).merchants)
})
test('referenced categories must be archived and suspend matching',()=>{
  const custom={id:'food',name:'Weekly basket',parent:'Groceries',archived:false}
  const dir={...d,categories:[custom],merchants:[{...market,categoryId:'food'}]}
  expect(()=>plan(dir,[],{type:'drop',id:'food'})).toThrow('in use')
  const tx=row('test')
  matcher(dir)(tx)
  expect(tx.subcategory).toBe('Weekly basket')
  const archived=plan(dir,[],{type:'category',category:{...custom,archived:true}}).next
  expect(matcher(archived)(row('test'))).toBe(false)
})

test('inline category and child are committed with their merchant or rejected together',async()=>{
  const repo=memoryRepository()
  const create=[{id:'parent',name:'Hobbies',archived:false},{id:'child',parent:'parent',name:'Art supplies',archived:false}]
  const merchant={...market,categoryId:'child',name:'XYZ',aliases:['WWW XYZ']}
  await expect(repo.manage(0,{type:'save',merchant,apply:false,create:[create[0],{...create[1],name:'Groceries'}]})).rejects.toThrow('unique')
  expect((await repo.load()).revision).toBe(0)
  await repo.manage(0,{type:'save',merchant,create,apply:false})
  const w=await repo.load()
  const match=matcher({merchants:w.merchants,categories:w.categories!})
  for(const description of ['UPI/123456/WWW XYZ','POS/XYZ/234567']) {
    const tx={...row('test'),description}
    expect(match(tx)).toBe(true)
    expect(tx).toMatchObject({merchant:'XYZ',category:'Hobbies',subcategory:'Art supplies'})
  }
})

test('explicit selection updates confirmed merchant and category without expanding future matches',async()=>{
  const repo=memoryRepository([{id:'a',alias:'Synthetic',currency:'INR'}])
  for(const [i,id] of ['one','two','locked'].entries())
    await repo.commitBatch(i,{id,accountId:'a'},[{...row(id,id==='locked'),description:'Unrelated'}])
  const cmd={type:'save' as const,merchant:market,apply:true,selectedIds:['one','locked']}
  await expect(repo.manage(3,{...cmd,selectedIds:['one','missing']})).rejects.toThrow('Selection changed')
  expect((await repo.load()).merchants).toHaveLength(0)
  await repo.manage(3,cmd)
  const w=await repo.load()
  expect(w.rows.map(r=>r.merchant)).toEqual([market.name,undefined,market.name])
  expect(w.rows[2].category).toBe('Groceries')
  expect(w.rows[0].classification.confirmed).toBe(true)
  expect(matcher({...w,categories:[]})({...row('new'),description:'Unrelated'})).toBe(false)
})

test('delete unassigns selected and automatic payments while protecting other labels',async()=>{
  const repo=memoryRepository([{id:'a',alias:'Synthetic',currency:'INR'}])
  await repo.commitBatch(0,{id:'old',accountId:'a'},[row('old')])
  await repo.manage(1,{type:'save',merchant:market,apply:true,selectedIds:['old']})
  await repo.commitBatch(2,{id:'future',accountId:'a'},[row('future')])
  await repo.commitBatch(3,{id:'protected',accountId:'a'},[row('protected',true)])
  await repo.manage(4,{type:'delete',id:market.id})
  const w=await repo.load()
  expect(w.rows.map(r=>r.category)).toEqual([undefined,undefined,'Personal'])
  for(const tx of w.rows.slice(0,2)) {
    expect(tx.merchantId).toBeUndefined()
    expect(tx.merchant).toBeUndefined()
    expect(tx).toMatchObject({classification:row(tx.id).classification,source:row(tx.id).source,amountPaise:-10000})
  }
})

test('explicit merchant selection preserves credits, manual categories, splits and refund links',()=>{
  const rows:Tx[]=[
    {...row('income'),amountPaise:10000,category:'Income'},
    {...row('cash',true),source:{format:'manual',row:1}},
    {...row('split'),split:[{category:'Food',paise:3000},{category:'Books',paise:7000}]},
    {...row('purchase'),category:'Books'},
    {...row('refund',true),amountPaise:10000,category:'Books',link:{id:'purchase',type:'refund'}},
    {...row('transfer',true),link:{id:'peer',type:'transfer'}}
  ]
  const {affected}=plan(d,rows,{type:'save',merchant:market,apply:true,selectedIds:rows.map(r=>r.id)})
  expect(affected).toHaveLength(rows.length)
  for(const [i,r] of rows.entries()) {
    expect(affected[i]).toMatchObject({merchant:market.name,merchantId:market.id,amountPaise:r.amountPaise})
    expect(affected[i].split).toEqual(r.split)
    expect(affected[i].link).toEqual(r.link)
    expect(affected[i].category).toBe(r.split || r.link?.type==='transfer'?r.category:'Groceries')
  }
})

test('merchant edit repairs stale assignments by ID and supports undo',async()=>{
  const repo=memoryRepository([{id:'a',alias:'Synthetic',currency:'INR'}])
  await repo.commitBatch(0,{id:'old',accountId:'a'},[row('old',true)])
  await repo.manage(1,{type:'save',merchant:market,apply:true,selectedIds:['old']})
  const changed={...market,categoryId:'Shopping'}
  await repo.manage(2,{type:'save',merchant:changed,apply:false})
  await repo.manage(3,{type:'save',merchant:changed,apply:false,syncCategory:true})
  expect((await repo.load()).rows[0]).toMatchObject({category:'Shopping',categoryId:'Shopping'})
  await repo.change(4,{type:'undo'})
  expect((await repo.load()).rows[0].category).toBe('Groceries')
})

test('Income stays visible with legacy, archived and same-name custom categories',()=>{
  const dir={...d,categories:[
    {id:'old',name:'Income',archived:false},
    {id:'old-child',name:'Salary',parent:'old',archived:false},
    {id:'other',name:'Interest',parent:'Other',archived:false},
    {id:'hidden',name:'Freelance',parent:'old',archived:true},
  ]}
  const {active}=catalog(dir)
  expect(active[0].id).toBe('old')
  expect(active.filter(c=>c.parent==='old').map(c=>c.name)).toEqual(
    ['Salary','Freelance','Business income','Interest','Dividends','Rental income','Other income'])
  expect(active.find(c=>c.name==='Salary')?.id).toBe('old-child')
  expect(active.some(c=>c.id==='hidden')).toBe(false)
  expect(()=>matcher(dir)).not.toThrow()
  expect(()=>plan(d,[],{type:'category',category:{id:'dup',name:'Salary',archived:false}})).toThrow(/unique/)
})

test('F6 sample rules are confined to demo and user merchants remain available in private workspaces',()=>{
  const privateDirectory:Directory={mode:'private',categories:[],merchants:[],pending:0}
  expect(catalog(privateDirectory).merchants).toEqual([])
  expect(catalog({...privateDirectory,mode:'demo'}).merchants).toHaveLength(6)
  const saved=plan(privateDirectory,[],{type:'save',merchant:market,apply:false}).next
  expect(catalog(saved).merchants.map(m=>m.id)).toEqual([market.id])
})

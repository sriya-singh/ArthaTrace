import {test,expect} from 'vitest'
import {defaults,snapshot,simulate,emi} from '@/domain/scenario'
import {empty,memoryRepository} from '@/adapters/storage/memory'
import {exportBackup,restoreBackup} from '@/adapters/storage/protection'
import type {Tx} from '@/domain/ledger/explorer'

function tx(id:string,amountPaise:number):Tx {
  return {id,category:id,amountPaise,postedOn:'2026-11-05',currency:'INR',accountId:'a',batchId:'b',
    fingerprint:id,source:{format:'pdf',row:1},reviewReasons:[],classification:{via:'manual',confirmed:true}}
}
const data={...empty(),accounts:[{id:'a',alias:'Account',currency:'INR' as const}],
  batches:[{id:'b',accountId:'a',start:'2026-11-01',end:'2026-11-30',partial:false,status:'Verified' as const}],
  rows:[tx('Salary',6000000),tx('Rent',-1800000),tx('EMI',-630000),tx('Other',-1820000)]}
const base=snapshot(data,'2026-11','a')
test('F12 independent monthly changes and exact reset',()=>{
  const original=structuredClone(base)
  const paused={...defaults,savings:'127500',pause:true}
  expect(simulate(base,paused).simulated.runway).toBe(3)
  expect(simulate(base,{...paused,rent:'20'}).simulated).toMatchObject({runway:2.77,deficit:1080000})
  expect(simulate(base,{...defaults,rent:'20'}).simulated).toMatchObject({rent:2160000,spending:4610000,surplus:1390000,rate:2317})
  expect(simulate(base,defaults).simulated).toEqual(simulate(base,defaults).original)
  expect(base).toEqual(original)
  expect(()=>snapshot({...data,rows:[]},'2026-11','a')).toThrow(/No transactions/)
})
test('F12 includes classified rows with pending review and excludes unresolved movements',()=>{
  const rows=[...data.rows,{...tx('Unknown',90000),category:undefined}]
  const plan=snapshot({...data,rows,batches:[]},'2026-11','a',new Map([['Rent',['Check']]]))
  expect(plan).toMatchObject({review:2,partial:true,unresolved:1})
  expect(simulate(plan,defaults).original).toMatchObject({income:6000000,spending:4250000})
  expect(snapshot({...data,rows},'2026-11','a')).toMatchObject({partial:false,review:1,unresolved:1})
})
test('F12 single replacements, conflict checks and invalid terms',()=>{
  expect(emi('120000','0','12')).toBe(1000000)
  expect(emi('120000','12','12')).toBe(1066185)
  for(const term of ['0','-1','1.5','']) expect(()=>emi('10','1',term)).toThrow()
  expect(()=>emi('10','-1','12')).toThrow()
  const loan={...defaults,loan:true,principal:'120000',replace:'EMI'}
  expect(simulate(base,loan).simulated.spending).toBe(4620000)
  expect(()=>simulate(base,{...loan,removed:['EMI']})).toThrow()
  expect(()=>simulate(base,{...defaults,rent:'20',removed:['Rent']})).toThrow()
  expect(simulate(base,{...defaults,removed:['Rent']}).simulated.spending).toBe(2450000)
})
test('F12 preserve other income and isolate investments',()=>{
  const plan={...base,income:6100000,investing:2000000}
  expect(simulate(plan,{...defaults,salary:'-100'}).simulated.income).toBe(100000)
  expect(simulate(plan,defaults).simulated.shortfall).toBe(150000)
  expect(simulate(plan,{...defaults,invest:false}).simulated.shortfall).toBe(0)
})
test('F12 saved assumptions become stale only after ledger changes',async()=>{
  const repo=memoryRepository([],structuredClone(data))
  const item={id:crypto.randomUUID(),name:'Plan',revision:0,stale:false,account:'a',period:'2026-11',inputs:defaults}
  await repo.scenario(0,item)
  expect((await repo.load()).scenarios).toEqual([item])
  await repo.commitBatch(1,{...data.batches[0],id:'next',start:'2026-12-01',end:'2026-12-31'},
    [{...tx('Food',-100),postedOn:'2026-12-01',batchId:'next'}])
  expect((await repo.load()).scenarios?.[0].stale).toBe(true)
  await expect(repo.scenario(2,item)).rejects.toThrow()
  await repo.scenario(2,{...item,revision:2})
  expect((await repo.load()).scenarios?.[0].stale).toBe(false)
})
test('F12 backup preserves encrypted scenario settings',async()=>{
  const password='synthetic passphrase example'
  const workspace={...empty(),revision:2,scenarios:[{id:crypto.randomUUID(),name:'Synthetic break',revision:1,
    stale:true,account:'',period:'2026-11',inputs:{...defaults,pause:true,savings:'127500'}}]}
  const backup=await exportBackup(workspace,password)
  expect(backup).not.toContain('Synthetic break')
  await expect(restoreBackup(backup,password)).resolves.toEqual(workspace)
})

test('F12 percent and amount by category, splits, contributions and conflicts',()=>{
  const plan=snapshot({...data,categories:[{id:'side',name:'Tutoring',parent:'Income',archived:false}],
    rows:[...data.rows,{...tx('Tutoring',100000),category:'Income',subcategory:'Tutoring',description:'Salary'},
      {...tx('Fuel',-50000),category:'Transport',subcategory:'Fuel'},
      {...tx('Mixed',-20000),category:undefined,split:[{category:'Fuel',paise:10000},{category:'Dining',paise:10000}]}]},'2026-11','a')
  const adjust=(label:string,value:string,mode:'percent'|'amount'='percent')=>({key:plan.groups.find(g=>g.label===label)!.key,value,mode})
  const fuel=adjust('Transport / Fuel','-50')
  const changes=[fuel,adjust('Income / Tutoring','20'),adjust('Investment / Stocks','500','amount')]
  const result=simulate(plan,{...defaults,adjustments:changes})
  expect(result.simulated).toMatchObject({income:6120000,investing:50000,spending:4290000})
  expect(result.comparisons[0]).toMatchObject({original:60000,simulated:30000})
  expect(simulate(plan,{...defaults,salary:'-100'}).simulated.income).toBe(100000)
  expect(()=>simulate(plan,{...defaults,adjustments:[fuel,adjust('Transport','10')]})).toThrow(/parent/)
  expect(()=>simulate(plan,{...defaults,adjustments:changes,pause:true})).toThrow(/already/)
  expect(()=>simulate(plan,{...defaults,adjustments:[adjust('Housing / Rent','10')],rent:'15'})).toThrow(/already/)
})

test('F12 monthly rupee targets preserve other income and project cash and savings over the selected duration',()=>{
  const plan={...base,income:6100000}
  const direct={...defaults,salaryMode:'amount' as const,salary:'70,000',rentMode:'amount' as const,rent:'20,000.50',savings:'5000',months:'2'}
  expect(simulate(plan,direct).simulated).toMatchObject({income:7100000,rent:2000050,spending:4450050,cashChange:5299900,savingsLeft:5799900,deficit:0})
  expect(simulate(base,{...defaults,pause:true,savings:'127500',months:'4'}).simulated).toMatchObject({runway:3,deficit:4250000,savingsLeft:0,cashChange:-17000000})
  expect(simulate(base,defaults).simulated.savingsLeft).toBeNull()
  expect(()=>simulate(plan,{...direct,rent:'-1'})).toThrow()
  expect(()=>simulate(plan,{...direct,removed:['Rent']})).toThrow(/Rent/)
})

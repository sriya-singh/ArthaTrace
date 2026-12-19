import {expect,test} from 'vitest'
import {detectRecurring} from '@/domain/recurring'
import type {Tx} from '@/domain/ledger/explorer'

// Frozen synthetic labels for monthly-v1 evaluation. Each row describes a
// different service. Dates are MMDD in 2025, amounts are integer paise.
type Case=[string,boolean,string,number[],string?,string?]
const heldOut:Case[]=[
  ['North Journal',true,'0102 0203 0303 0402 0502',[8900,8900,8900,10500,10500],'04:10500'],
  ['Azure Fibre',true,'0113 0212 0313 0412',[69900,69900,69900,69900]],
  ['Radio Lane',true,'0129 0228 0329 0429',[5900,5900,5900,6900],'04:6900'],
  ['Music Archive',true,'0104 0206 0305 0404',[11900,11900,12400,12400]],
  ['West Gym',true,'0107 0208 0307 0407 0508',[160000,160000,175000,175000,175000],'03:175000'],
  ['Arcade Club',true,'0119 0221 0319 0419',[12900,12900,12900,12900]],
  ['Desk Pass',true,'0131 0228 0331 0430 0531',[200000,200000,200000,200000,200000]],
  ['Gas Meter',true,'0117 0216 0315 0418',[86000,79100,114000,90000],undefined,'Utilities'],
  ['Course Access',true,'0204 0305 0403 0505',[19900,19900,22900,22900],'04:22900'],
  ['Weekend News',true,'0123 0222 0324 0424',[3500,3500,3500,3500]],
  ['School Van',true,'0108 0209 0314 0409 0508',[140000,140000,140000,140000,140000]],
  ['Coast Hosting',true,'0115 0214 0316 0415 0514',[39900,39900,39900,39900,49900],'05:49900'],
  ['Station Books',false,'0102 0222 0318 0329 0508',[34500,8500,29000,14000,5000]],
  ['Sunday Market',false,'0105 0205 0304 0405',[34000,89000,39000,87000],undefined,'Groceries'],
  ['Central Eats',false,'0106 0210 0307 0424',[16000,64500,23400,4600]],
  ['Art Workshop',false,'0111 0118 0125 0201',[30000,30000,30000,30000]],
  ['Local Cinema',false,'0109 0328 0409 0529',[70000,42000,50000,20000]],
  ['Bus Ticket',false,'0202 0301 0502',[4500,4500,4500]],
  ['Holiday Taxi',false,'0126 0129 0201 0427',[19000,13500,8500,40000]],
  ['Sports Supply',false,'0201 0203 0214 0221',[4500,7000,21000,25000]]
]
function score(labels:string[][],predictions:string[][]) {
  const remaining=new Set(labels)
  for(const ids of predictions) {
    const match=[...remaining].find(expected=>ids.filter(id=>expected.includes(id)).length/new Set([...ids,...expected]).size>=0.8)
    if(match) remaining.delete(match)
  }
  const tp=labels.length-remaining.size
  return {tp,fp:predictions.length-tp,fn:remaining.size,precision:predictions.length?tp/predictions.length:null,recall:labels.length?tp/labels.length:null}
}
test('F11 held-out service IoU and independent price-event scores',()=>{
  const labels:string[][]=[],prices:string[][]=[],rows:Tx[]=[]
  for(const [name,regular,days,amounts,change,category] of heldOut) {
    const entries=days.split(' ').map((d,i):Tx=>({id:name+d,accountId:'synthetic',batchId:'sample',
      merchant:name,merchantId:name,category:category??'Other',currency:'INR',      postedOn:'2025-'+d.slice(0,2)+'-'+d.slice(2),amountPaise:-amounts[i],fingerprint:name+d,
      classification:{via:'manual',confirmed:true},source:{format:'pdf',row:i+1},reviewReasons:[]}))
    rows.push(...entries)
    if(regular) labels.push(entries.map(r=>r.id))
    if(change) prices.push([name+':'+change])
  }
  const {series}=detectRecurring({rows},'2025-05-31')
  const detection=score(labels,series.map(s=>s.cycles.map(c=>c.row.id)))
  const alerts=score(prices,series.flatMap(s=>s.prices.map(p=>[s.name+':'+p.date.slice(5,7)+':'+p.current])))
  console.info('monthly-v1 synthetic benchmark',JSON.stringify({detection,alerts}))
  expect(detection).toMatchObject({tp:11,fp:1,fn:1})
  expect(alerts).toMatchObject({tp:5,fp:0,fn:0})
  expect(score([],[])).toMatchObject({precision:null,recall:null})
})

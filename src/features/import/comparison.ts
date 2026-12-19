import {money} from '@/domain/ledger/reconcile'

export function impactLabel(amount:number|null,income:boolean) {
  if(amount===null) return 'No comparison'
  if(!amount) return 'No change'
  const change=income?(amount>0?'more income':'less income'):(amount>0?'less spent':'more spent')
  return money(Math.abs(amount))+' '+change
}

export function balanceLabel(amount:number|null) {
  if(amount===null) return 'No data'
  if(!amount) return 'Broke even'
  return money(Math.abs(amount))+(amount<0?' deficit':' surplus')
}

export function changeLabel(before:number,after:number,change:number) {
  if(!change) return after===0?'Broke even both months':after<0?'Deficit was unchanged':'Surplus was unchanged'
  const amount=money(Math.abs(change))
  if(after===0) return 'Broke even after a '+balanceLabel(before)
  if(before===0) return 'Moved from breaking even to a '+balanceLabel(after)
  if(before<0 && after<0) return 'Deficit '+(change>0?'shrank':'grew')+' by '+amount
  if(before>0 && after>0) return 'Surplus '+(change>0?'rose':'fell')+' by '+amount
  return 'Moved from a '+balanceLabel(before)+' to a '+balanceLabel(after)
}

import {money} from '@/domain/ledger/reconcile'
import {shiftMonth} from '@/domain/cashflow'
import {shortMonth} from './Chart'

function period(key:string) {
  return shortMonth(key)+' '+key.slice(0,4)
}

export function recurringChange(before:bigint,after:bigint,credit:boolean) {
  const difference=after-before
  if(!difference) return {text:'No change',tone:'neutral'}
  const amount=difference<0n?-difference:difference
  const direction=difference>0n?'more':'less'
  const bps=before>0n?(amount*10000n+before/2n)/before:null
  const percent=bps===null?'':bps===0n?' (under 0.01%)':' ('+bps/100n+'.'+String(bps%100n).padStart(2,'0')+'%)'
  return {
    text:(credit?'Received ':'Paid ')+money(Number(amount))+' '+direction+percent,
    tone:(difference>0n)===credit?'gain':'loss'
  }
}

export function RecurringChange({month,before,after,credit,complete=true}:{
  month:string;before?:bigint;after?:bigint;credit:boolean;complete?:boolean
}) {
  const previous=period(shiftMonth(month,-1))
  const current=period(month)
  const noun=credit?'credit':'payment'
  if(before===undefined && after===undefined) return <div className="rec-change">No records for {previous} or {current}</div>
  if(before===undefined || after===undefined) {
    return <div className="rec-change">No {noun} recorded in {after===undefined?current:previous} · No comparison</div>
  }
  if(!Number.isSafeInteger(Number(before)) || !Number.isSafeInteger(Number(after)))
    return <div className="rec-change">Comparison unavailable</div>
  const change=recurringChange(before,after,credit)
  return <div className="rec-change">
    <strong className={change.tone}>{change.text}</strong>
    <span>{previous} {money(Number(before))} → {current} {money(Number(after))}</span>
    {!complete && <span>Partial coverage · Recorded amounts only</span>}
  </div>
}

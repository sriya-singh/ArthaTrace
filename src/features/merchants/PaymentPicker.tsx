import { useMemo, useState } from 'react'
import { findPayments } from '@/domain/merchantNames'
import { money } from '@/domain/ledger/reconcile'
import type { Workspace } from '@/application/repository'

type Props=Pick<Workspace,'rows'|'accounts'> & {
  query:string
  search:(text:string)=>void
  selected:Set<string>
  select:(ids:Set<string>)=>void
}

export function PaymentPicker({rows,accounts,query,search,selected,select}:Props) {
  const [limit,show]=useState(10)
  const [onlySelected,toggle]=useState(false)
  const {matches,fallback}=useMemo(()=>findPayments(rows,query),[rows,query])
  const visible=onlySelected?rows.filter(r=>selected.has(r.id)):matches
  const all=matches.length>0 && matches.every(r=>selected.has(r.id))
  function change(ids:string[],checked:boolean) {
    const next=new Set(selected)
    for(const id of ids) {
      if(checked) next.add(id)
      else next.delete(id)
    }
    select(next)
    if(!next.size) toggle(false)
  }
  return <div className="payment-picker">
    <label>Find statement payments<input type="search" value={query} autoComplete="off"
      placeholder="Fuzzy search by description, merchant or reference"
      onKeyDown={e=>{if(e.key==='Enter') e.preventDefault()}}
      onChange={e=>{toggle(false);show(10);search(e.target.value)}}/></label>
    {fallback && matches.length>0 && !onlySelected && <p role="status">Showing similar keywords in any order.</p>}
    <div className="payment-tools">
      {matches.length>0 && !onlySelected && <label className="check">
        <input type="checkbox" checked={all} onChange={e=>change(matches.map(r=>r.id),e.target.checked)}/>
        Select all {matches.length} {matches.length===1?'match':'matches'}
      </label>}
      {selected.size>0 && <>
        <button type="button" onClick={()=>{toggle(!onlySelected);show(10)}}>{onlySelected?'Show matches':'View selected ('+selected.size+')'}</button>
        <button type="button" onClick={()=>{select(new Set());toggle(false)}}>Clear selection</button>
      </>}
    </div>
    {!visible.length && query.trim() && <p role="status">No matching transactions.</p>}
    {visible.length>0 && <div className="payment-list">
      {visible.slice(0,limit).map(r=><label key={r.id}>
        <input type="checkbox" checked={selected.has(r.id)} onChange={e=>change([r.id],e.target.checked)}/>
        <span>{r.description||r.merchant||'Transaction'}<small>{r.postedOn} · {accounts.find(a=>a.id===r.accountId)?.alias} · {money(r.amountPaise)}
          {r.merchant && r.description && ' · '+r.merchant}</small>
        </span>
      </label>)}
      {visible.length>limit && <button type="button" onClick={()=>show(limit+20)}>Show more payments</button>}
    </div>}
    {selected.size>0 && <p>Only the selected payments will be assigned. Future matching uses the saved name and aliases.</p>}
  </div>
}

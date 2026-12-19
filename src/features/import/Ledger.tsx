import {SpendingEstimate} from './EconomicContext'
import {useLocation,useNavigate} from 'react-router-dom'
import {expense} from '@/domain/categories'
import { findPayments } from '@/domain/merchantNames'
import { useLayoutEffect, useState, useRef, useMemo } from 'react'
import { useStore } from 'zustand'
import type { createSession } from '@/app/session'
import { add, money } from '@/domain/ledger/reconcile'
import { parsePaise } from '@/domain/money/parse'
import { allocations, flags, impact, type Tx } from '@/domain/ledger/explorer'
import { TransactionEditor } from './TransactionEditor'
import { ReviewInbox } from './ReviewInbox'
import { Dashboard } from './Dashboard'
import { classificationEngine } from '@/domain/merchants'
import type { Evidence } from '@/domain/classification'

export type Store = ReturnType<typeof createSession>
const empty={account:'',query:'',from:'',to:'',category:'',min:'',max:'',review:''}
const size=10
const categoryPath=(row:Tx)=>row.category && row.subcategory?row.category+' / '+row.subcategory:undefined
function search(rows:Tx[],filter:typeof empty,warnings:Map<string,string[]>) {
  try {
    const min=filter.min.trim()?parsePaise(filter.min):0
    const max=filter.max.trim()?parsePaise(filter.max):Number.MAX_SAFE_INTEGER
    if(min<0 || max<min || (filter.from && filter.to && filter.from>filter.to))
      return {matches:[],error:'Check the date and amount ranges.'}
    const result=findPayments(rows,filter.query)
    const matches=result.matches.filter(r=>{
      const review=warnings.get(r.id)!.length>0
      return (!filter.account || filter.account===r.accountId) && (!filter.from || r.postedOn>=filter.from) &&
        (!filter.to || r.postedOn<=filter.to) &&
        (!filter.review || (filter.review==='review'?review:!review)) &&
        (!filter.category || categoryPath(r)===filter.category || allocations(r).some(a=>a.category===filter.category)) &&
        Math.abs(r.amountPaise)>=min && Math.abs(r.amountPaise)<=max
    })
    const net=matches.reduce((n,r)=>add(n,r.amountPaise),0)

    const allocated=filter.category?matches.filter(r=>expense(r)).reduce((n,r)=>
      allocations(r).reduce((m,a)=>categoryPath(r)===filter.category || a.category===filter.category?add(m,a.paise):m,n),0):undefined
    return {matches,net,allocated,fallback:result.fallback}
  } catch {return {matches:[],error:'Check INR amounts and total size.'}}
}

export function Ledger({store}:{store:Store}) {
  const location=useLocation()
  const navigate=useNavigate()
  const transactions=location.pathname==='/transactions'
  const context=location.pathname==='/spending' || (location.pathname==='/scenarios' && location.state?.fromContext)
  const state=useStore(store)
  const {rows,batches,accounts,change,error,encrypted,history,revision}=state
  const [offset,setOffset]=useState(0)
  const [filter,setFilter]=useState(empty)
  const [editing,edit]=useState<Tx|'cash'>()
  const panel=useRef<HTMLElement>(null)
  const count=useRef(batches.length)
  useLayoutEffect(()=>{
    if(batches.length>count.current) panel.current?.scrollIntoView({block:'start'})
    count.current=batches.length
  },[batches.length])
  const {merchants,categories:directory}=state
  const {warnings,evidence}=useMemo(()=>{
    const warnings=flags(rows)
    const evidence=new Map<string,Evidence>()
    const classify=classificationEngine({mode:state.mode,merchants,categories:directory})
    for(const row of rows) {
      if((row.category && row.category!=='Uncategorized') || row.classification.confirmed || row.link || row.split) continue
      const result=classify(row)
      evidence.set(row.id,result)
      const reason=result.exact?'Merchant rule available':result.reason
      if(!row.reviewSkipped && reason && (result.exact || result.choices.length || result.model)) warnings.get(row.id)?.push(reason)
    }
    return {warnings,evidence}
  },[rows,merchants,directory,state.mode])
  const categories=useMemo(()=>[...new Set(rows.flatMap(r=>[...allocations(r).map(a=>a.category),categoryPath(r)]).filter((v):v is string=>!!v))].sort(),[rows])
  const {matches,net,allocated,fallback,error:invalid}=useMemo(()=>search(rows,filter,warnings),[rows,filter,warnings])
  const start=Math.min(offset,Math.max(0,Math.floor((matches.length-1)/size)*size))
  const last=batches.findLast(b=>b.format!=='manual')
  const alias=(id:string)=>accounts.find(a=>a.id===id)?.alias
  function field(key:keyof typeof empty) {
    return {value:filter[key],onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement>)=>{
      setFilter({...filter,[key]:e.target.value});setOffset(0)
    }}
  }
  async function remove(id:string) {
    const {removed,affected,feedback}=impact(state,id)
    const outgoing=removed.filter(r=>r.link && r.link.type==='refund').length
    if(!confirm('Remove '+removed.length+' entries from '+alias(removed[0].accountId)+'?\n'+
      affected.length+' linked entries return to review. '+outgoing+' refund links removed.\n'+
      feedback.length+' feedback records will be removed.\n'+
      'Totals and balances will be recalculated. Edit undo history will be cleared.')) return
    if(await change(revision,{type:'remove',id})) {setFilter(empty);setOffset(0)}
  }
  const prior=history.at(-1)
  const batchLine=(batch:typeof batches[number])=><div className="batch" key={batch.id}>
    <p><strong>{alias(batch.accountId)}</strong> · {String(batch.start)} – {String(batch.end)}
      {' · '}{String(batch.count)} added · Statement {String(batch.status)} · {batch.partial?'Partial coverage':'Complete coverage'}
      {batch.difference!==undefined && <strong role="alert"> · {String(batch.difference)}</strong>}
      {Array.isArray(batch.skippedLines) && batch.skippedLines.length>0 && <span> · {batch.skippedLines.length} skipped during extraction</span>}
    </p>
    <button onClick={()=>void remove(batch.id)}>{batch===last?'Undo last import':batch.format==='manual'?'Remove cash entry':'Remove import'}</button>
  </div>
  return <>
    {context?<SpendingEstimate store={store} warnings={warnings}/>:!!rows.length && <Dashboard store={store} warnings={warnings}/>}
    {!!rows.length && <ReviewInbox store={store} evidence={evidence} warnings={warnings}/>}
    {!transactions?<div className="import-receipt">
      {last && <><p role="status">{rows.length} {rows.length===1?"transaction":"transactions"} · {encrypted?"Saved in vault":"Cleared on refresh or lock"}</p>{batchLine(last)}</>}
    </div>
    :<section ref={panel} className="ledger mapping" aria-label="Transaction explorer">
    <div className="explorer-head">
      <div>{rows.length>0 && <small>{encrypted?'Vault ledger':'Session ledger'}</small>}<h2>Transaction explorer</h2></div>
      <div className="pager">
        {!!rows.length && <button onClick={()=>void navigate('/spending',{state:{workspace:location.state?.workspace??'/private',returnTo:'/transactions'}})}>Spending estimate</button>}
        {prior && <button onClick={()=>{
          if(confirm('Undo the last change affecting '+prior.length+' entries, starting with '+prior[0].description+'? Restore '+money(prior[0].amountPaise)+' and '+(prior.length-1)+' related entries. Totals and balances will update.'))
            void change(revision,{type:'undo'})
        }}>Undo edit</button>}
        <button className="action" onClick={()=>edit('cash')}>Add cash entry</button>
      </div>
    </div>
    {editing && <TransactionEditor store={store} row={editing==='cash'?undefined:editing}
      evidence={editing==='cash'?undefined:evidence.get(editing.id)} close={()=>edit(undefined)}/>}
    <p role="status">{rows.length} {rows.length===1?'transaction':'transactions'} · {encrypted?'Saved in vault':'Cleared on refresh or lock'}</p>
    {state.mode==='demo' && error && <p role="alert">{error}</p>}
    {last && batchLine(last)}
    {batches.length>Number(!!last) && <details><summary>Other imports and cash entries</summary>
      {batches.filter(b=>b!==last).map(batchLine)}</details>}
    {!!rows.length && <>
      <div className="options filters" role="search" aria-label="Filter ledger">
        <label>Merchant or details<input type="search" placeholder="Fuzzy search" autoComplete="off" {...field('query')}/></label>
        <label>Account<select {...field('account')}><option value="">All accounts</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.alias}</option>)}</select></label>
        <label>From date<input type="date" {...field('from')}/></label>
        <label>To date<input type="date" {...field('to')}/></label>
        <label>Category<select {...field('category')}><option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Minimum ₹<input inputMode="decimal" {...field('min')}/></label>
        <label>Maximum ₹<input inputMode="decimal" {...field('max')}/></label>
        <label>Review status<select {...field('review')}><option value="">All entries</option><option value="review">Needs review</option><option value="clear">No flags</option></select></label>
        <button onClick={()=>{setFilter(empty);setOffset(0)}}>Clear filters</button>
      </div>
      {invalid ? <p role="alert">{invalid}</p> : <p role="status">{matches.length} {matches.length===1?'match':'matches'} · Net {money(net!)}
        {allocated!==undefined && ' · Expense allocations '+money(allocated)}
        {fallback && ' · Showing similar keywords in any order.'}</p>}
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Committed transactions">
        <table aria-label="Session transactions">
          <thead><tr>{['Account','Date','Merchant / particulars','Amount','Category','Balance','Source'].map(s=><th key={s}>{s}</th>)}</tr></thead>
          <tbody>{matches.slice(start,start+size).map(r=><tr key={r.id}>
            <td>{alias(r.accountId)}</td><td>{r.postedOn}</td>
            <td><button className="tx-open" onClick={()=>edit(r)}>{r.merchant||r.description||'Edit transaction'}</button>
              {r.merchant && r.description}
              {!!warnings.get(r.id)?.length && <div className="ledger-warning">{warnings.get(r.id)?.join(' · ')}</div>}</td>
            <td>{money(r.amountPaise)}</td>
            <td>{r.split?allocations(r).map(a=>a.category+' '+money(a.paise)).join(' · '):r.subcategory?r.category+' / '+r.subcategory:r.category??r.link?.type??'Uncategorized'}</td>
            <td>{r.balancePaise===undefined?'—':money(r.balancePaise)}</td>
            <td>{r.source.format==='manual'?'Cash':'Page '+r.source.page+' · '+r.source.row}</td>
          </tr>)}</tbody>
        </table>
      </div>
      {matches.length>size && <div className="pager">
        <button disabled={!start} onClick={()=>setOffset(start-size)}>Previous ledger rows</button>
        <p>{start+1}–{Math.min(matches.length,start+size)} of {matches.length}</p>
        <button disabled={start+size>=matches.length} onClick={()=>setOffset(start+size)}>Next ledger rows</button>
      </div>}
    </>}
  </section>}</>
}

import {categoryInput,expense} from '@/domain/categories'
import { catalog,path } from '@/domain/merchants'
import { normalizationVersion,paymentFacts,type Evidence,type Suggestion } from '@/domain/classification'
import { useLayoutEffect, useRef, useState } from 'react'
import { useStore } from 'zustand'
import { canPair, type Tx, type Action } from '@/domain/ledger/explorer'
import { parsePaise } from '@/domain/money/parse'
import { money } from '@/domain/ledger/reconcile'
import type { Store } from './Ledger'


const decimal=(n:number)=>(n<0?'-':'')+Math.floor(Math.abs(n)/100)+'.'+String(Math.abs(n)%100).padStart(2,'0')
const blank=()=>({category:'',amount:''})

export function TransactionEditor({store,row,evidence,close,split=false}:{store:Store,row?:Tx,evidence?:Evidence,close:()=>void,split?:boolean}) {
  const state=useStore(store)
  const {revision,rows,accounts,batches,change}=state
  const {categories,merchants,active}=catalog(state)
  const choices:Suggestion[]=evidence?.exact?[{...evidence.exact,via:'exact'}]:evidence?.choices??[]
  const [version]=useState(revision)
  const [relation,setRelation]=useState(row?.link?.type==='refund'?'refund':row?.link?'transfer':'')
  const [amount,setAmount]=useState(row?decimal(row.amountPaise):'')
  const [parts,setParts]=useState(row?.split?.map(a=>({category:a.category,amount:decimal(a.paise)}))??(split?[blank(),blank()]:[]))
  const [pair,setPair]=useState(row?.link?.id??'')
  const [card,setCard]=useState(row?.link?.type==='settlement')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{const el=dialog.current!;el.showModal();return ()=>el.close()},[])
  const batch=batches.find(b=>b.id===row?.batchId)
  const alias=(id:string)=>accounts.find(a=>a.id===id)?.alias
  let paise=0
  try {paise=parsePaise(amount)} catch { /* Validate on submit. */ }
  const linking=!!relation
  const debit=!linking && paise<0
  const targets=row && linking ? rows.filter(t=>t.id!==row.id && (relation==='refund'
    ? expense(t) && t.postedOn<=row.postedOn
    : canPair({...row,amountPaise:paise},t))) : []
  const target=targets.find(t=>t.id===pair)
  async function submit(form:HTMLFormElement) {
    if(busy) return
    const data=new FormData(form)
    const value=(name:string)=>String(data.get(name)??'').trim()
    setBusy(true)
    setError('')
    try {
      const amountPaise=parsePaise(amount)
      const category=value('Category')||(!linking && row?.category==='Uncategorized'?'Uncategorized':'')
      const action:Action=row ? {type:'edit',id:row.id,values:{
        merchant:value('Merchant'),amountPaise,category,reason:value('Reason'),
        split:debit && parts.length ? parts.map(p=>({category:p.category.trim(),paise:parsePaise(p.amount)})):undefined,
        link:linking && target?{id:target.id,type:relation==='refund'?'refund':card?'settlement':'transfer'}:undefined,
      }} : {type:'cash',description:value('Description'),date:value('Date'),amountPaise,category}
      if(row && relation==='transfer' && target && row.link?.id!==target.id &&
        !confirm('Mark both entries as transfers? This replaces the other entry’s classification and any category allocations.')) return
      if(await change(version,action)) close()
      else setError(store.getState().error??'Could not save.')
    } catch {setError('Enter INR amounts with up to two decimal places.')}
    finally {setBusy(false)}
  }
  return <dialog ref={dialog} className="approval-dialog" onCancel={e=>{e.preventDefault();if(!busy) close()}} aria-labelledby="edit-heading">
    <form className="approval" autoComplete="off" onSubmit={e=>{e.preventDefault();void submit(e.currentTarget)}}>
      <div className="approval-top"><h2 id="edit-heading">{row?'Edit transaction':'Add cash entry'}</h2>
        <button type="button" aria-label="Close editor" disabled={busy} onClick={close}>×</button></div>
      <div className="approval-body"><fieldset disabled={busy}>
        <datalist id="categories">{active.map(c=><option key={c.id} value={categoryInput(c,categories)} label={path(categories,c.id)}/>)}</datalist>
        <datalist id="merchants">{merchants.filter(m=>m.enabled).map(m=><option key={m.id} value={m.name}/>)}</datalist>
        {row ? <div className="statement-summary">
          <strong>{row.description}</strong>
          <p>{alias(row.accountId)} · {row.postedOn} · {row.source.format==='manual'?'Manual cash':'Page '+row.source.page+' · line '+row.source.row}
            {row.reference && ' · Ref '+row.reference}{row.valueDate && ' · Value date '+row.valueDate}</p>
          <p>{row.classification.confirmed?'Confirmed':'Unconfirmed'} · {row.classification.via==='user_rule'?'Merchant rule':row.classification.via==='dictionary'?'Built-in rule':row.classification.via}
            {row.classification.ruleId ? ' · '+row.merchant+' v'+String(row.classification.ruleVersion) : ''} · {String(batch?.status)}
            {row.balancePaise!==undefined && ' · Balance '+money(row.balancePaise)}</p>
          <p>Original {money(row.originalPaise??row.amountPaise)}</p>
          <p>{paymentFacts(row).channel??'Other channel'}
            {!!row.classification.matchedAlias && ' · Matched “'+String(row.classification.matchedAlias)+'”'}
            {!!(evidence || row.classification.normalizationVersion) && ' · Normalization v'+String(row.classification.normalizationVersion??normalizationVersion)}</p>
          {evidence?.reason && <p>{evidence.reason}</p>}
          {choices.length>0 && <section className="classification-hints">
            <strong>Suggestions for “{evidence?.name}”</strong>
            {choices.map(hit=><p key={hit.merchant.id}>
              <b>{hit.merchant.name}</b> · {path(categories,hit.merchant.categoryId)}<br/>
              {hit.source==='dictionary'?'Built-in':'Your rule'} v{hit.merchant.version} · “{hit.alias}” · {hit.via==='exact'?'Exact match':'Distance '+hit.distance?.toFixed(3)}
            </p>)}
            {choices.some(hit=>hit.via==='fuzzy') && <p>Lower distance means a closer spelling match. No category was applied.</p>}
          </section>}
          {row.corrections?.map(c=><p key={c.at}>{c.at.slice(0,10)} · {money(c.before)} → {money(c.after)} · {c.reason}</p>)}
        </div> : <p>Recorded in a separate cash account. Use a minus sign for spending. For earnings, choose Income or one of its subcategories.</p>}
        <div className="options period">
          {row ? <>
            <label>Merchant<input name="Merchant" list="merchants" maxLength={120} defaultValue={row.merchant}/></label>
          </> : <>
            <label>Description<input required maxLength={200} name="Description"/></label>
            <label>Date<input required type="date" name="Date"/></label>
          </>}
          <label>Signed amount ₹<input required value={amount} placeholder="-250.00" onChange={e=>setAmount(e.target.value)}/></label>
          {!linking && !(debit && parts.length) && <label>Category<input name="Category" list="categories" maxLength={80} defaultValue={row?.subcategory??(row?.category==='Uncategorized'?'':row?.category)} placeholder="Uncategorized"/></label>}
        </div>
        {row && paise!==row.amountPaise && <label>Reason for correction<input name="Reason" required maxLength={250}/></label>}
        {row && debit && <>
          <button type="button" onClick={()=>setParts(parts.length?[...parts,blank()]:[blank(),blank()])}>{parts.length?'Add allocation':'Split expense'}</button>
          {parts.map((part,i)=><div className="allocation" key={i}>
            <label>Category {i+1}<input required maxLength={80} list="categories" value={part.category} onChange={e=>setParts(parts.map((p,j)=>i===j?{...p,category:e.target.value}:p))}/></label>
            <label>Allocation {i+1} ₹<input required inputMode="decimal" value={part.amount} onChange={e=>setParts(parts.map((p,j)=>i===j?{...p,amount:e.target.value}:p))}/></label>
            <button type="button" aria-label={'Remove allocation '+(i+1)} onClick={()=>setParts(parts.length===2?[]:parts.filter((_,j)=>i!==j))}>−</button>
          </div>)}

          {!!parts.length && <p>Enter positive amounts totalling {money(Math.abs(paise))}. Removing one of the last two allocations cancels the split.</p>}
        </>}
        {row && <div className="pager">
          <button type="button" onClick={()=>{setRelation(relation==="transfer"?"":"transfer");setPair("")}}>{relation==="transfer"?"Cancel transfer link":"Link transfer"}</button>
          {paise>0 && <button type="button" onClick={()=>{setRelation(relation==="refund"?"":"refund");setPair("")}}>{relation==="refund"?"Cancel refund link":"Link refund"}</button>}
        </div>}
        {linking && <>
          {relation==='transfer' && <label className="check"><input type="checkbox" checked={card} onChange={e=>setCard(e.target.checked)}/>Card settlement</label>}
          <label>{relation==='refund'?'Original expense':'Other account · within 3 days'}
            <select required value={target?.id??''} onChange={e=>setPair(e.target.value)}>
              <option value="">{targets.length?'Choose transaction':'No matches'}</option>
              {targets.map(t=><option key={t.id} value={t.id}>{alias(t.accountId)} · {t.postedOn} · {t.description} · {money(t.amountPaise)} · {t.source.row}</option>)}
            </select>
          </label>
          {target && relation==='refund' && (target.split?
            <label>Refund category<select name="Category" key={target.id} required defaultValue={row?.category??''}>
              <option value="">Choose original category</option>
              {[...new Set(target.split.map(part=>part.category))].map(c=><option key={c}>{c}</option>)}
            </select></label>:<p>Inherits {target.category??'Uncategorized'}.</p>)}
        </>}
      </fieldset></div>
      <div className="approval-bottom"><p role={error?'alert':'status'}>{error || (row?'Changes apply to this entry and its links.':'Cash entries can be edited later.')}</p>
        <button className="action" disabled={busy}>{row?'Save changes':'Record cash'}</button></div>
    </form>
  </dialog>
}

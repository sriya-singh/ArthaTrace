import {Screen} from '@/app/Frame'
import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {useStore} from 'zustand'
import {catalog,path} from '@/domain/merchants'
import {groups,reviewPlan,type Decision,type ReviewAction} from '@/domain/review'
import {money} from '@/domain/ledger/reconcile'
import type {Evidence} from '@/domain/classification'
import type {Tx} from '@/domain/ledger/explorer'
import type {Store} from './Ledger'
import {TransactionEditor} from './TransactionEditor'

type Props={store:Store;evidence:Map<string,Evidence>;warnings:Map<string,string[]>}
export function ReviewInbox(props:Props) {
  const navigate=useNavigate()
  const {pathname,state:route}=useLocation()
  const open=pathname==='/review'
  const state=useStore(props.store)
  const workspace=state.encrypted?'/vault':state.mode==='demo'?'/demo':'/private'
  const list=useMemo(()=>[true,false].flatMap(flagged=>groups(state.rows.filter(r=>!!props.warnings.get(r.id)?.length===flagged),props.evidence)),[state.rows,props.evidence,props.warnings])
  return <>
    {open && <Inbox {...props} list={list} close={()=>void navigate(route?.returnTo??workspace,{replace:true,state:{workspace}})}/>}
  </>
}

function Inbox({store,evidence,warnings,list,close}:Props & {list:Tx[][];close:()=>void}) {
  const state=useStore(store)
  const {categories,active}=catalog(state)
  const [tab,setTab]=useState(list.some(g=>!g[0].reviewSkipped && warnings.get(g[0].id)?.length)?'Needs review':'Uncategorized')
  const [focus,select]=useState('')
  const [editor,edit]=useState<{row:Tx;split:boolean}>()
  const [filter,search]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,fail]=useState('')
  const [notice,tell]=useState('')
  const [preview,show]=useState<{decision:Decision;revision:number;rows:Tx[]}>()
  const body=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{body.current?.scrollTo(0,0)},[focus,preview,tab])
  const group=list.find(g=>g.some(r=>r.id===focus))
  const row=group?.find(r=>r.id===focus)
  const current=row && evidence.get(row.id)
  const options=current?.exact?[current.exact]:current?.choices??[]
  const flagged=state.rows.filter(r=>warnings.get(r.id)?.some(reason=>reason==='Possible cash duplicate' || r.reviewReasons.includes(reason) || reason==='Over-refunded'))
  const shown=list.filter(g=>!!g[0].reviewSkipped===(tab==='Skipped') &&
    (tab==='Skipped' || !!warnings.get(g[0].id)?.length===(tab==='Needs review')) && g.some(r=>
    [r.description,evidence.get(r.id)?.name].some(s=>s?.toLowerCase().includes(filter.trim().toLowerCase()))))
  const account=(r:Tx)=>state.accounts.find(a=>a.id===r.accountId)?.alias
  const details=(r:Tx)=>account(r)+' · '+r.postedOn+' · '+money(r.amountPaise)+' · '+r.description
  function reset() {select('');show(undefined);fail('');tell('')}
  async function save(action:ReviewAction|'undo',message:string) {
    if(busy) return
    setBusy(true)
    const ok=action==='undo'?await state.change(state.revision,{type:'undo'}):
      await state.review(preview?.revision??state.revision,action)
    setBusy(false)
    if(ok) {reset();tell(message)}
    else fail(store.getState().error??'Could not save. Reopen the inbox.')
  }
  function prepare(form:HTMLFormElement) {
    if(!row) return
    const data=new FormData(form)
    const decision:Decision={id:crypto.randomUUID(),txId:row.id,merchant:String(data.get('merchant')??'').trim(),
      categoryId:String(data.get('category')),remember:data.has('remember'),train:false,earlier:data.get('scope')==='earlier'}
    try {
      const {after}=reviewPlan(state,decision)
      fail('');show({decision,rows:after,revision:state.revision})
    } catch(e) {fail(e instanceof Error?e.message:'Check the label.')}
  }
  if(editor) return <TransactionEditor store={store} row={editor.row} split={editor.split}
    close={()=>{edit(undefined);reset()}}/>
  const prior=state.history.at(-1)
  return <Screen className="approval-dialog inbox" title="inbox-heading" close={()=>{if(!busy)close()}}>
    <div className="approval">
      <div className="approval-top">
        <h2 id="inbox-heading">Review inbox</h2>
        <button aria-label="Close inbox" disabled={busy} onClick={close}>×</button>
      </div>
      <div className="approval-body" ref={body}>
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <fieldset disabled={busy}>
          {!row && <>
            <div className="inbox-tools">
              {['Needs review','Uncategorized','Skipped','Alerts'].map(t=><button key={t} aria-pressed={tab===t}
                onClick={()=>{reset();setTab(t);search('')}}>{t}</button>)}
            </div>
            {tab==='Alerts'?<>
              <p>{flagged.length} ledger alerts · Check duplicates, links and balances.</p>
              {flagged.map(r=><button className="inbox-item" key={r.id} onClick={()=>edit({row:r,split:false})}>
                <strong>{warnings.get(r.id)?.join(' · ')}</strong>{details(r)}
              </button>)}
            </>:<>
              <input type="search" aria-label="Search review inbox" placeholder="Merchant or description" value={filter} onChange={e=>search(e.target.value)}/>
              <p>{shown.length} {shown.length===1?'group':'groups'} · {shown.reduce((n,g)=>n+g.length,0)} transactions</p>
              {shown.map(g=>{
                const first=g[0],info=evidence.get(first.id)
                const suggestion=info?.exact??info?.choices[0]
                return <button className="inbox-item" key={first.id} onClick={()=>{reset();select(first.id)}}>
                  <strong>{info?.name??first.description??'Unknown'} · {g.length}</strong>
                  {info?.reason??(info?.exact?'Exact rule available':'Uncategorized')}
                  {suggestion && ' · '+path(categories,suggestion.merchant.categoryId)}
                  <span>{g.slice(0,2).map(r=>r.description).join(' · ')}</span>
                </button>
              })}
            </>}
          </>}
          {row && group && <form key={row.id} id="review-decision" hidden={!!preview}
            onSubmit={e=>{e.preventDefault();prepare(e.currentTarget)}}>
            {group.length>1 && <label>Transaction<select value={row.id} onChange={e=>{select(e.target.value);fail('')}}>
              {group.map(r=><option key={r.id} value={r.id}>{details(r)} · line {r.source.row}</option>)}
            </select></label>}
            <div className="statement-summary"><strong>{row.description}</strong>
              <p>{account(row)} · {row.postedOn} · {money(row.amountPaise)} · Page {row.source.page} · line {row.source.row}</p>
              <p>{current?.reason??(current?.exact?'Exact rule available':'Choose a category')}</p>
              {options.map(hit=><button type="button" key={hit.merchant.id} onClick={e=>{
                const form=e.currentTarget.form!
                ;(form.elements.namedItem('merchant') as HTMLInputElement).value=hit.merchant.name
                ;(form.elements.namedItem('category') as HTMLSelectElement).value=hit.merchant.categoryId
              }}>Use {hit.merchant.name} · {path(categories,hit.merchant.categoryId)}</button>)}
            </div>
            <div className="options period">
              <label>Merchant<input name="merchant" maxLength={80} autoComplete="off" defaultValue={options[0]?.merchant.name??current?.name??row.merchant??''}/></label>
              <label>Category<select name="category" required defaultValue={options.length===1?options[0].merchant.categoryId:''}>
                <option value="">Choose category</option>
                {active.map(c=><option key={c.id} value={c.id}>{path(categories,c.id)}</option>)}
              </select></label>
            </div>
            <label className="check"><input type="radio" name="scope" value="single" defaultChecked/>This transaction only</label>
            {current?.name && <>
              {group.length>1 && !row.reviewSkipped && <label className="check"><input name="scope" type="radio" value="earlier"/>Apply to earlier unconfirmed rows ({group.length-1})</label>}
              <label className="check"><input type="checkbox" name="remember"/>Remember this merchant</label>
            </>}
            <div className="inbox-tools">
              <button type="button" onClick={()=>void save({txId:row.id,skip:!row.reviewSkipped},row.reviewSkipped?'Returned to inbox.':'Moved to skipped.')}>{row.reviewSkipped?'Return to inbox':'Skip'}</button>
              {row.amountPaise<0 && <button type="button" onClick={()=>edit({row,split:true})}>Split expense</button>}
              <button type="button" onClick={()=>edit({row,split:false})}>Edit transaction</button>
            </div>
          </form>}
          {preview && <div>
            <h3>Confirm {preview.rows.length} {preview.rows.length===1?'transaction':'transactions'}</h3>
            <p>{preview.decision.remember?'Remember for future matches':'No new rule'}</p>
            {preview.decision.remember && current?.name && <p>Future match · {current.name} → {preview.decision.merchant}</p>}
            {preview.rows.map(r=><div className="inbox-item" key={r.id}>
              {details(r)}<strong>{r.merchant} · {path(categories,r.categoryId!)}</strong>
            </div>)}
          </div>}
        </fieldset>
      </div>
      <div className="approval-bottom">
        {row?<><button disabled={busy} onClick={()=>{if(preview) show(undefined);else reset()}}>Back</button>
          {preview?<button disabled={busy} className="action" onClick={()=>void save(preview.decision,'Decision saved.')}>Confirm decision</button>:
            <button disabled={busy} form="review-decision" className="action" type="submit">Preview decision</button>}</>:
          <><button disabled={busy || !prior} onClick={()=>{
            if(prior && confirm('Undo the latest ledger edit affecting '+prior.length+' entries, starting with '+prior[0].description+'? Associated feedback and unchanged rules created by that decision will be reversed.'))
              void save('undo','Latest edit undone.')
          }}>Undo last edit</button><button className="action" disabled={busy} onClick={close}>Done</button></>}
      </div>
    </div>
  </Screen>
}

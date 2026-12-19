import {incomeCategory} from '@/domain/categories'
import {Sparkles} from 'lucide-react'
import {Screen} from '@/app/Frame'
import { fuzzy } from '@/domain/merchantNames'
import { useLayoutEffect,useMemo,useRef,useState } from 'react'
import { useLocation,useNavigate } from 'react-router-dom'
import { useStore } from 'zustand'
import type { Store } from '../import/Ledger'
import { catalog,defaults,isDefault,names,normalize,path,plan,suggestions,type Suggestion,type Merchant,type Command,type Category } from '@/domain/merchants'
import { money } from '@/domain/ledger/reconcile'
import { PaymentPicker } from './PaymentPicker'

export function MerchantAccess({store}:{store:Store}) {
  const navigate=useNavigate()
  const {pathname,state}=useLocation()
  const workspace=useStore(store,s=>s.encrypted?'/vault':s.mode==='demo'?'/demo':'/private')
  const rows=useStore(store,s=>s.rows)
  const merchants=useStore(store,s=>s.merchants)
  const hints=useMemo(()=>suggestions(rows,workspace==='/demo'?[...defaults,...merchants]:merchants),[rows,merchants,workspace])
  const open=pathname==='/merchants'
  function go(to:string) {void navigate(to,{replace:open,state:{workspace,suggestions:to==='/merchants'}})}
  return <>
    <div className="merchant-access">
      {hints.length>0 && <button className="manager-open action" onClick={()=>go('/merchants')}>
        <Sparkles aria-hidden="true" size={18}/>Review {hints.length} merchant {hints.length===1?'suggestion':'suggestions'}
      </button>}
    </div>
    {open && <Manager store={store} hints={hints} review={!!state?.suggestions} close={()=>go(state?.returnTo??workspace)}/>}
  </>
}

type Form = {merchant:Merchant;splitFrom?:string;hint?:Suggestion;combined?:string[]}
type Confirmation={cmd:Command;revision:number;title:string}
function Manager({store,close,hints,review}:{store:Store,close:()=>void,hints:Suggestion[],review:boolean}) {
  const state=useStore(store)
  const {merchants,categories,active}=useMemo(()=>catalog({merchants:state.merchants,categories:state.categories,mode:state.mode}),[state.merchants,state.categories,state.mode])
  const parents=active.filter(c=>!c.parent)
  const [categorySearch,searchCategories]=useState('')
  const branches=parents.map(p=>({parent:p,children:active.filter(c=>c.parent===p.id)}))
    .filter(({parent,children})=>[parent,...children].some(c=>normalize(c.name).includes(normalize(categorySearch))))
  const [tab,show]=useState<'Merchants'|'Categories'|'Suggestions'>(review?'Suggestions':'Merchants')
  const [limit,setLimit]=useState(10)
  const [query,search]=useState('')
  const [description,setDescription]=useState('')
  const found=useMemo(()=>description.trim()?suggestions(state.rows,merchants,description):hints,[state.rows,description,hints,merchants])
  const [source,filter]=useState('')
  const [category,choose]=useState('')
  const [form,edit]=useState<Form>()
  const [parent,setParent]=useState('')
  const [child,setChild]=useState('')
  const [newParent,setNewParent]=useState('')
  const [newChild,setNewChild]=useState('')
  const [selected,select]=useState<Suggestion[]>([])
  const [paymentIds,setPaymentIds]=useState(new Set<string>())
  const [paymentSearch,setPaymentSearch]=useState<string>()
  const [merchantName,setMerchantName]=useState('')
  const [merge,setMerge]=useState('')
  const [target,setTarget]=useState('')
  const [pending,preview]=useState<Confirmation>()
  const [error,fail]=useState('')
  const [message,tell]=useState('')
  const [busy,setBusy]=useState(false)
  const body=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{body.current?.scrollTo(0,0)},[form,pending,tab,merge])
  const sourceOf=(m:Merchant)=>!isDefault(m.id)?'Custom':state.merchants.some(x=>x.id===m.id)?'Override':'Built-in'
  const descriptions=useMemo(()=>{
    const map=new Map<string,string[]>()
    for(const row of state.rows) {
      if(!row.merchantId || !row.description) continue
      if(!map.has(row.merchantId)) map.set(row.merchantId,[])
      map.get(row.merchantId)!.push(row.description)
    }
    return map
  },[state.rows])
  const results=fuzzy(merchants.filter(m=>(!source||sourceOf(m)===source) &&
    (!category || m.categoryId===category || categories.find(c=>c.id===m.categoryId)?.parent===category)),
    query,m=>[...names(m),...descriptions.get(m.id)??[]])
  function reset() {fail('');tell('');edit(undefined);preview(undefined);setMerge('');setTarget('');select([])}
  function begin(merchant?:Merchant,splitFrom?:string,hint?:Suggestion,combined?:string[]) {
    reset()
    const m=merchant??{id:crypto.randomUUID(),name:'',categoryId:'',aliases:[],version:1,enabled:true,train:false}
    const group=categories.find(c=>c.id===m.categoryId)?.parent
    setParent(group??m.categoryId)
    setChild(group?m.categoryId:'')
    setNewParent('');setNewChild('')
    setMerchantName(m.name)
    setPaymentSearch(undefined)
    setPaymentIds(new Set())
    edit({merchant:m,splitFrom,hint,combined})
  }
  function combine() {
    const combined=selected.map(h=>h.name)
    const name=combined.reduce((a,b)=>a.length<=b.length?a:b)
    const variants=new Set(selected.flatMap(h=>[h.name,...h.aliases]))
    variants.delete(name)
    begin({id:crypto.randomUUID(),name,aliases:[...variants],categoryId:'',enabled:true,train:false,version:1},
      undefined,undefined,combined)
  }

  const destinations=merchants.filter(m=>m.enabled && active.some(c=>c.id===m.categoryId) &&
    !incomeCategory({category:path(categories,m.categoryId).split(' / ')[0]}))
  function combineExisting(id:string) {
    const merchant=destinations.find(m=>m.id===id)
    if(!merchant || !selected.length) return
    const aliases=new Map([...merchant.aliases,...selected.flatMap(h=>[h.name,...h.aliases])].map(n=>[normalize(n),n]))
    aliases.delete(normalize(merchant.name))
    void save({type:'save',merchant:{...merchant,aliases:[...aliases.values()]},apply:true,addedAliasesOnly:true},
      'Add '+selected.map(h=>h.name).join(', ')+' to '+merchant.name+' · '+path(categories,merchant.categoryId)+'?',true)
  }
  async function save(cmd:Command,title:string,confirm=false) {
    if(busy) return
    fail('');tell('')
    try {
      const result=plan(state,state.rows,cmd,state.history)
      if(confirm) {preview({cmd,revision:state.revision,title});return}
      setBusy(true)
      if(!await state.manage(pending?.revision??state.revision,cmd)) throw Error(store.getState().error??'Save failed.')
      reset()
      tell(title+(result.affected.length?' · '+result.affected.length+' updated':''))
    } catch(e) {fail(e instanceof Error?e.message:'Check the selected rule.')}
    finally {setBusy(false)}
  }
  const current=form?.merchant
  const affected=pending && pending.revision===state.revision?plan(state,state.rows,pending.cmd,state.history).affected:[]
  const originals=new Map(pending?.cmd.type==='save' && (pending.cmd.selectedIds || pending.cmd.syncCategory)?state.rows.map(r=>[r.id,r] as const):[])
  const mismatches=current?state.rows.filter(r=>r.merchantId===current.id && !r.link && !r.split &&
    r.categoryId!==(child||parent) && !paymentIds.has(r.id)).length:0
  return <Screen className="approval-dialog manager" title="manager-title" close={()=>{if(!busy)close()}}>
    <div className="approval mapping">
      <div className="approval-top"><h2 id="manager-title">Merchant Manager</h2>
          <button aria-label="Close manager" disabled={busy} onClick={close}>×</button></div>
      <div className="manager-tabs">
        {(['Merchants','Suggestions','Categories'] as const).map(t=><button key={t} className={t==="Suggestions" && hints.length?"suggestion-tab":undefined} disabled={busy}
          aria-pressed={tab===t} onClick={()=>{
            reset()
            show(t)
          }}>{t==="Suggestions" && !!hints.length && <Sparkles aria-hidden="true" size={16}/>}{t}{t==='Suggestions'?' · '+hints.length:''}</button>)}
      </div>
      <div className="approval-body" ref={body}>
        {message && <p role="status">{message}</p>}
        <fieldset disabled={busy}>
        {pending ? <>
          <h3>{pending.title}</h3>
          {pending.revision!==state.revision?<p>Workspace changed. Cancel and preview again.</p>:<>
            {pending.cmd.type==='delete'
              ? <p>Remove this merchant and its assigned category from {affected.length} transactions, including confirmed assignments. Transactions stay in the ledger.</p>
              : <p>{affected.length} earlier {affected.length===1?'transaction':'transactions'} will change. {originals.size
                ? 'Merchant categories replace previous categories, including confirmed ones. Splits and links are preserved.'
                : 'Confirmed labels stay unchanged.'}</p>}
            {affected.map(r=><p key={r.id}>{state.accounts.find(a=>a.id===r.accountId)?.alias} · {r.postedOn} · {r.description} · {money(r.amountPaise)}
              {originals.get(r.id)?.merchant && ' · '+originals.get(r.id)?.merchant} → {r.merchant??'Unassigned'} {r.category} {r.subcategory}</p>)}
          </>}
          
        </> : tab==='Categories' ? <>
          <p>Choose Top level for a category, or select a parent to add a subcategory.</p>
          <form className="options" autoComplete="off" onSubmit={e=>{
            e.preventDefault()
            const data=new FormData(e.currentTarget)
            void save({type:'category',category:{id:crypto.randomUUID(),name:String(data.get('name')),parent:String(data.get('parent'))||undefined,archived:false}},'Category added')
          }} key={state.revision}>
            <label>Category name<input name="name" required maxLength={80}/></label>
            <label>Parent category<select name="parent"><option value="">Top level</option>{parents.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <button className="action">Add category</button>
          </form>
          <label>Search categories<input type="search" placeholder="Income, Salary, Fuel…" value={categorySearch} onChange={e=>searchCategories(e.target.value)}/></label>
          <div className="category-branches">
            {branches.map(({parent,children})=><div key={parent.id}>
              <strong>{parent.name}</strong>
              <span>{children.map(c=>c.name).join(' · ')||'No subcategories'}</span>
            </div>)}
          </div>
          {!branches.length && <p>No matching active categories.</p>}
          {!!state.categories.length && <h3>Manage custom categories</h3>}
          {state.categories.filter(c=>normalize(path(categories,c.id)).includes(normalize(categorySearch))).map(c=><div className="merchant-row" key={c.id}>
            <span>{path(categories,c.id)} {c.archived?'· Archived':''}</span>
            <div><button onClick={()=>void save({type:'category',category:{...c,archived:!c.archived}},c.archived?'Category restored':'Category archived')}>{c.archived?'Restore':'Archive'}</button>
            <button onClick={()=>void save({type:'drop',id:c.id},'Delete '+c.name+'?',true)}>Delete</button></div>
          </div>)}
        </> : current && form ? <form autoComplete="off" key={current.id} onSubmit={e=>{
          e.preventDefault()
          const data=new FormData(e.currentTarget)
          const selectedIds=paymentIds.size?[...paymentIds]:undefined
          const apply=!!selectedIds || data.has('apply')
          const syncCategory=data.has('syncCategory')
          const create:Category[]=[]
          let categoryId=parent
          if(parent==='new') {
            categoryId=crypto.randomUUID()
            create.push({id:categoryId,name:newParent.trim(),archived:false})
          }
          if(child==='new') {
            const id=crypto.randomUUID()
            create.push({id,name:newChild.trim(),parent:categoryId,archived:false})
            categoryId=id
          } else if(child) categoryId=child
          if(create.some(c=>!c.name)) return fail('Enter a name for each new category.')
          const merchant={...current,name:String(data.get('name')),categoryId,
            aliases:String(data.get('aliases')).split(',').map(a=>a.trim()).filter(Boolean),
            enabled:data.has('enabled'),train:false}
          if(form.hint || form.combined) {
            const originals=form.combined??(form.hint?[form.hint.name]:[])
            const variants=new Map([...merchant.aliases,...originals].map(n=>[normalize(n),n]))
            variants.delete(normalize(merchant.name))
            merchant.aliases=[...variants.values()]
          }
          void save({type:'save',merchant,apply,splitFrom:form.splitFrom,create,selectedIds,syncCategory},
            selectedIds?'Assign selected payments to '+merchant.name+'?':syncCategory?'Update merchant categories?':apply?'Apply rule to earlier matches?':'Merchant saved',apply||syncCategory)
        }}>
          <h3>{form.combined?'Combine suggestions':form.splitFrom?'Split alias':merchants.some(m=>m.id===current.id)?'Edit merchant':'New merchant'}</h3>
          {form.combined && <p>{form.combined.join(' · ')} will match the same merchant. Choose a display name below.</p>}
          {form.hint && <p>Found {form.hint.name} in {form.hint.count} {form.hint.count===1?'payment':'payments'}. Renaming keeps this name as an alias.</p>}
          <div className="options">
            <label>Merchant name<input name="name" maxLength={80} required value={merchantName} onChange={e=>setMerchantName(e.target.value)} readOnly={!!form.splitFrom}/></label>
            <label>Aliases, comma separated<input name="aliases" defaultValue={current.aliases.join(', ')}/></label>
            <label>Category<select required value={parent} onChange={e=>{setParent(e.target.value);setChild('')}}>
              <option value="">Choose category</option>{parents.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              <option value="new">+ New category</option>
            </select></label>
            {parent==='new' && <label>New category name<input required maxLength={80} value={newParent} onChange={e=>setNewParent(e.target.value)}/></label>}
            <label>Subcategory<select disabled={!parent} value={child} onChange={e=>setChild(e.target.value)}>
              <option value="">None</option>{active.filter(c=>c.parent===parent && !!parent).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              <option value="new">+ New subcategory</option>
            </select></label>
            {child==='new' && <label>New subcategory name<input required maxLength={80} value={newChild} onChange={e=>setNewChild(e.target.value)}/></label>}
          </div>
          {mismatches>0 && <label className="check"><input type="checkbox" name="syncCategory" defaultChecked/>
            Update category on {mismatches} existing {mismatches===1?'payment':'payments'} for this merchant</label>}
          {!form.hint && !form.combined && !form.splitFrom && state.rows.length>0 &&
            <PaymentPicker rows={state.rows} accounts={state.accounts} selected={paymentIds} select={setPaymentIds}
              query={paymentSearch??merchantName} search={setPaymentSearch}/>}
          <label className="check"><input name="enabled" type="checkbox" defaultChecked={current.enabled}/>Use for future matches</label>
          {!paymentIds.size && <label className="check"><input name="apply" type="checkbox"/>Apply to earlier unconfirmed rows{form.hint?' · preview before saving':''}</label>}
          <div className="manager-actions"><button type="button" onClick={reset}>Cancel</button><button className="action">{paymentIds.size?'Preview assignment ('+paymentIds.size+')':'Save merchant'}</button></div>
          {!form.splitFrom && merchants.some(m=>m.id===current.id) && current.aliases.length>0 && <>
            <h3>Move an alias to its own merchant</h3>
            {current.aliases.map(a=><button type="button" key={a} onClick={()=>begin({...current,id:crypto.randomUUID(),name:a,aliases:[],train:false},current.id)}>Split {a}</button>)}
          </>}
        </form> : tab==='Suggestions' ? <>
          <h3>From your imported statements</h3>
          <label>Search descriptions<input type="search" value={description} autoComplete="off" placeholder="Try a name or partial spelling" onChange={e=>{setDescription(e.target.value);setLimit(10)}}/></label>
          <p>{description.trim()?found.length+" matches · Includes one-time payments":"Repeated phrases from at least two payments. Search to include one-time payments."}</p>
          {!!(found.length || selected.length) && <div className="combine-bar">
            <span>{selected.length?selected.map(h=>h.name).join(' · '):'Select names that belong to the same merchant.'}</span>
            <button className="action" disabled={selected.length<2} onClick={combine}>Combine selected ({selected.length})</button>
            
            {!!destinations.length && <label>Combine with existing merchant
              <select value="" disabled={!selected.length} onChange={e=>combineExisting(e.target.value)}>
                <option value="">{selected.length?'Choose merchant to preview':'Select a suggestion first'}</option>
                {destinations.map(m=><option key={m.id} value={m.id}>{m.name} · {path(categories,m.categoryId)}</option>)}
              </select>
            </label>}
            {selected.length>0 && <button onClick={()=>select([])}>Clear</button>}
          </div>}
          {!found.length && <p>No matching merchant suggestions.</p>}
          {found.slice(0,limit).map(h=><div className="merchant-row suggestion" key={h.name} role="group" aria-label={h.name}>
            <div><label className="check"><input type="checkbox" aria-label={'Select '+h.name}
              checked={selected.some(item=>item.name===h.name)} onChange={e=>select(e.target.checked?[...selected,h]:selected.filter(item=>item.name!==h.name))}/>
              <strong>{h.name}</strong></label>
              <p>{h.count} {h.count===1?'payment':'payments'} · {h.count>1?'Repeated phrase':'Search result'}</p>
              <details><summary>Statement examples</summary>
                {h.examples.map(r=><p key={r.id}>{r.postedOn} · {money(r.amountPaise)} · {r.description}</p>)}
              </details>
            </div>
            <button className="action" onClick={()=>begin({id:crypto.randomUUID(),name:h.name,aliases:h.aliases,categoryId:"",enabled:true,train:false,version:1},undefined,h)}>Add merchant</button>
          </div>)}
          {found.length>limit && <button onClick={()=>setLimit(limit+10)}>Show more suggestions</button>}
        </> : merge ? <>
          <h3>Merge {merchants.find(m=>m.id===merge)?.name}</h3>
          <p>Move its names and aliases to the selected rule. The destination keeps its category and settings. Past rows stay unchanged.</p>
          <label>Destination merchant<select value={target} onChange={e=>setTarget(e.target.value)}>
            <option value="">Choose merchant</option>{merchants.filter(m=>m.id!==merge && m.enabled).map(m=><option key={m.id} value={m.id}>{m.name} · {path(categories,m.categoryId)}</option>)}
          </select></label>
          <div className="manager-actions"><button onClick={reset}>Cancel</button><button disabled={!target} className="action" onClick={()=>void save({type:'merge',from:merge,to:target},'Merge into '+merchants.find(m=>m.id===target)?.name+'?',true)}>Merge merchants</button></div>
        </> : <>
          <div className="options">
            <label>Search merchants<input type="search" autoComplete="off" value={query} onChange={e=>search(e.target.value)} placeholder="Name, alias or description"/></label>
            {state.mode==="demo" && <label>Source<select value={source} onChange={e=>filter(e.target.value)}><option value="">All sources</option>{['Built-in','Override','Custom'].map(s=><option key={s}>{s}</option>)}</select></label>}
            <label>Category<select value={category} onChange={e=>choose(e.target.value)}><option value="">All categories</option>{categories.map(c=><option key={c.id} value={c.id}>{path(categories,c.id)}</option>)}</select></label>
            <button className="action" onClick={()=>begin()}>Add merchant</button>
          </div>
          {!results.length && <p>No matching merchants.</p>}
          {results.map(m=><div className="merchant-row" key={m.id} role="group" aria-label={m.name}>
            <div><strong>{m.name}</strong><p>{path(categories,m.categoryId)} · {sourceOf(m)} v{m.version}{!m.enabled?' · Disabled':!active.some(c=>c.id===m.categoryId)?' · Archived':''}</p>
              {m.aliases.length>0 && <p>Aliases · {m.aliases.join(', ')}</p>}</div>
            <div><button onClick={()=>begin(m)}>Edit</button>
              <button onClick={()=>void save({type:'save',merchant:{...m,enabled:!m.enabled},apply:false},m.enabled?'Rule disabled':'Rule enabled')}>{m.enabled?'Disable':'Enable'}</button>
              <button onClick={()=>{reset();setMerge(m.id)}}>Merge</button>
              {!isDefault(m.id)?<button onClick={()=>void save({type:'delete',id:m.id},'Delete '+m.name+'?',true)}>Delete</button>:
                sourceOf(m)==='Override' && <button onClick={()=>void save({type:'reset',id:m.id},'Reset '+m.name+'?',true)}>Reset</button>}</div>
          </div>)}
          {state.mode==="demo" && <button disabled={!state.merchants.some(m=>isDefault(m.id))} onClick={()=>void save({type:'defaults'},'Reset built-in merchants? Custom rules stay.',true)}>Reset defaults</button>}
        </>}
        </fieldset>
      </div>
      {pending && <fieldset className="confirm-bar" disabled={busy}><div className="manager-actions"><button onClick={()=>{
            if(pending.cmd.type==='save' && form) edit({...form,merchant:pending.cmd.merchant,splitFrom:pending.cmd.splitFrom})
            preview(undefined);fail('')
          }}>Cancel</button>
            <button className="action" disabled={pending.revision!==state.revision} onClick={()=>void save(pending.cmd,'Changes saved')}>Confirm changes</button></div></fieldset>}
      {error && <p className="approval-bottom" role="alert">{error}</p>}
    </div>
  </Screen>
}

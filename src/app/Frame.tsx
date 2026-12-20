import {useLayoutEffect,useRef,type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import {useStore} from 'zustand'
import {Newspaper,ArrowLeftRight,ChartNoAxesColumn,FileUp,House,Inbox,LockKeyhole,Repeat2,SlidersHorizontal,Store as Shop,FlaskConical,Timer,ShieldCheck} from 'lucide-react'
import {reviewable} from '@/domain/review'
import type {Store} from '@/features/import/Ledger'

export const screens=['/transactions','/merchants','/dashboard','/review','/recurring','/scenarios','/spending','/settings']

function Brand(){
  return <Link className="brand" to="/" aria-label="ArthaTrace home">
    <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
      <path fill="#558ff4" d="M14 4h8L10 32H1z"/>
      <path fill="#96c8ff" d="M14 4h8l13 28h-9z"/>
      <path fill="#3869bf" d="M13 20h9l3 7H10z"/>
    </svg>ArthaTrace
  </Link>
}

export function Start({children}:{children:ReactNode}){
  const {pathname}=useLocation()
  return <div className="app-frame entry">
    <nav className="rail" aria-label="Start">
      <Brand/>
      <div className="rail-links">
        <small>Get started</small>
        {([['/','Overview',House],['/context','Economic context',Newspaper],['/demo','Sample workspace',FlaskConical],['/private','Temporary workspace',Timer],['/vault','Vault access',LockKeyhole]] as const)
          .map(([to,name,Icon])=><Link key={to} to={to} aria-current={pathname===to?'page':undefined}><Icon/>{name}</Link>)}
      </div>
      <div className="rail-status"><ShieldCheck/>On this device</div>
    </nav>
    <main>{children}</main>
  </div>
}

export function Workspace({store,children}:{store:Store;children:ReactNode}){
  const {pathname,state}=useLocation()
  const navigate=useNavigate()
  const {rows,encrypted,mode,lock}=useStore(store)
  const demo=mode==='demo'
  const workspace=encrypted?'/vault':demo?'/demo':'/private'
  const transactions=pathname==='/transactions'
  const current=pathname==='/spending'?'/transactions':screens.includes(pathname) && (rows.length||pathname==='/merchants'||pathname==='/settings'||transactions)?pathname:workspace
  const count=rows.filter(r=>reviewable(r)&&!r.reviewSkipped).length
  const rail=useRef<HTMLElement>(null)
  useLayoutEffect(()=>{
    rail.current?.querySelector('[aria-current]')?.scrollIntoView({block:'nearest',inline:'nearest'})
  },[current])
  function go(to:string) {
    const returnTo=transactions?'/transactions':current===workspace?workspace:state?.returnTo
    void navigate(to,{state:{workspace,returnTo}})
    if(to===workspace||to==='/transactions') window.scrollTo(0,0)
  }
  function item(to:string,name:string,Icon:typeof FileUp,needsRows=false) {
    return <button disabled={needsRows && !rows.length} title={needsRows && !rows.length?'Import a statement or add a cash entry first':undefined}
      aria-current={current===to?'page':undefined} onClick={()=>go(to)}>
      <Icon/>{name}{to==='/review' && <span className="rail-count">{count}</span>}
    </button>
  }
  return <div className={'app-frame'+(transactions?' transactions-page':'')}>
    <nav className="rail" aria-label="Workspace navigation" ref={rail}>
      <Brand/>
      <div className="rail-links">
        <small>Workspace</small>
        {item(workspace,'Import statement',FileUp)}
        {item('/transactions','Transactions',ArrowLeftRight)}
        {item('/merchants','Merchant Manager',Shop)}
        {item('/review','Review inbox',Inbox,true)}
        <small>Insights</small>
        {item('/dashboard','Cash flow',ChartNoAxesColumn,true)}
        {item('/recurring','Recurring payments',Repeat2,true)}
        {item('/scenarios','What-if simulator',SlidersHorizontal,true)}
        {!demo && item('/settings','Privacy & storage',ShieldCheck)}
      </div>
      <div className="rail-status">
        {demo?<><FlaskConical/>Demo mode</>:encrypted?
          <button aria-label="Lock local vault" onClick={lock}><LockKeyhole/>Local vault <span>Lock now</span></button>:
          <><Timer/>Temporary session</>}
      </div>
    </nav>
    <main>{children}</main>
  </div>
}

// Keep the underlying workspace mounted so navigation retains drafts and ledger filters.
export function Screen({children,className,title,close,covered=false}:{children:ReactNode;className:string;title:string;close:()=>void;covered?:boolean}) {
  const ref=useRef<HTMLDialogElement>(null)
  const exit=useRef(close)
  useLayoutEffect(()=>{exit.current=close})
  useLayoutEffect(()=>{
    if(covered) return
    const previous=document.activeElement
    const heading=ref.current?.querySelector('h2')
    if(heading) {heading.tabIndex=-1;heading.focus({preventScroll:true})}
    function escape(event:KeyboardEvent) {
      if(event.key==='Escape' && !event.defaultPrevented && !document.querySelector('dialog:modal')) {
        event.preventDefault()
        exit.current()
      }
    }
    window.addEventListener('keydown',escape)
    return ()=>{
      window.removeEventListener('keydown',escape)
      if(previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll:true})
    }
  },[covered])
  return createPortal(<div className="page-host preview mapping" hidden={covered}>
    <dialog open ref={ref} className={className} aria-labelledby={title}>{children}</dialog>
  </div>,document.body)
}

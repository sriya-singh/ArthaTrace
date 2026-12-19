import {PublicContext} from './features/import/EconomicPage'
import {feed,releases} from './content/releases'
import {Start,Workspace,screens} from './app/Frame'
import { VaultPage } from './app/VaultPage'
import { Preview } from './features/import/Preview'
import { useStore } from 'zustand'
import { PrivateSession } from './app/PrivateSession'
import { createSession } from './app/session'
import { useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, useLocation } from 'react-router-dom'
import { ArrowRight, Download, Fingerprint, LockKeyhole, RotateCcw } from 'lucide-react'
import './style.css'

function Home() {
  useLayoutEffect(()=>{window.scrollTo(0,0)},[])
  return <Start>
    <section>
      <small>Personal finance · India</small>
      <h1>Where did your<br/>surplus go?</h1>
      <p>Start with a fictional salary account. Compare two months of spending and spot which charges changed.</p>
      <Link className="action" to="/demo">Explore Demo <ArrowRight size={19}/></Link>
    </section>
    <aside>
      <small>Personal statements</small>
      <Link className="action" to="/private"><Fingerprint/> Private Session</Link>
      <p>Temporary ledger. Cleared on refresh.</p>
      <Link className="action" to="/vault"><LockKeyhole/> Encrypted vault</Link>
      <p>Save and restore locally · Synthetic preview only</p>
    </aside>
  </Start>
}

function ContextPage() {
  useLayoutEffect(()=>{window.scrollTo(0,0)},[])
  return <Start>
    <section className="economic econ-page" aria-label="Economic context">
      <PublicContext feed={feed} records={releases}/>
    </section>
  </Start>
}

function Demo() {
  const [store] = useState(() => createSession('demo'))
  useLayoutEffect(() => store.getState().lock, [store])
  const revision = useStore(store, state => state.revision)
  const [layout, setLayout] = useState('split')
  return <Workspace store={store}>
    <section>
      <small>Synthetic demo · July – December 2026</small>
      <h1>Asha’s salary<br/>account</h1>
      <p>Preview the sample below and compare October with November. Look for Stream Plus and Cloud Box. Which price change was larger?</p>
      <Link className="back" to="/">← Back to start</Link>
    </section>
    <aside>
      <label htmlFor="layout">Statement layout</label>
      <select id="layout" value={layout} onChange={event => setLayout(event.target.value)}>
        <option value="split">Separate debit and credit</option>
        <option value="signed">Signed amount</option>
      </select>
      <a className="action" href={'/demo/' + layout + '.pdf'} download>Download PDF <Download size={18}/></a>
      <button onClick={() => { void store.getState().reset(); setLayout('split') }}><RotateCcw size={17}/> Reset demo</button>
      <p>Both layouts contain the same fictional transactions. Rows are shown before reconciliation.</p>
    </aside>
    <Preview store={store} key={layout} layout={layout} revision={revision}/>
  </Workspace>
}

function WorkspaceRoute() {
  const {pathname,state}=useLocation()
  if(pathname==='/context') return <ContextPage/>
  const workspace=screens.includes(pathname)?state?.workspace??'/private':pathname
  if(workspace==='/vault') return <VaultPage/>
  if(workspace==='/private') return <PrivateSession/>
  if(workspace==='/demo') return <Demo/>
  return <Home/>
}

createRoot(document.getElementById('root')!).render(
  <HashRouter>
    <WorkspaceRoute/>
  </HashRouter>
)

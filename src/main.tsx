import { Preview } from './features/import/Preview'
import { useStore } from 'zustand'
import { PrivateSession } from './app/PrivateSession'
import { createSession } from './app/session'
import { useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Routes, Route, Link } from 'react-router-dom'
import { ArrowRight, Download, Fingerprint, LockKeyhole, ChartNoAxesCombined, RotateCcw } from 'lucide-react'
import './style.css'

function Home() {
  return <>
    <section>
      <small>Personal finance · India</small>
      <h1>Where did your<br/>surplus go?</h1>
      <p>Start with a fictional salary account. Compare two months of spending and spot which charges changed.</p>
      <Link className="action" to="/demo">Explore Demo <ArrowRight size={19}/></Link>
    </section>
    <aside>
      <small>Personal statements</small>
      <Link className="action" to="/private"><Fingerprint/> Private Session</Link>
      <button disabled><LockKeyhole/> Create/Open Workspace</button>
      <p>Preview a text PDF in this tab. Saved workspaces are unavailable.</p>
    </aside>
  </>
}

function Demo() {
  const [store] = useState(() => createSession('demo'))
  useLayoutEffect(() => store.getState().lock, [store])
  const revision = useStore(store, state => state.revision)
  const [layout, setLayout] = useState('split')
  return <>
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
    <Preview store={store} key={layout + revision} layout={layout} revision={revision}/>
  </>
}

createRoot(document.getElementById('root')!).render(
  <HashRouter>
    <header><Link to="/"><ChartNoAxesCombined/>ArthaTrace</Link><span>Local preview</span></header>
    <main><Routes>
      <Route path="/private" element={<PrivateSession/>}/><Route path="/demo" element={<Demo/>}/>
      <Route path="*" element={<Home/>}/>
    </Routes></main>
  </HashRouter>
)

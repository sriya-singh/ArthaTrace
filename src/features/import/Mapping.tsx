import { Approval } from './Approval'
import { formats, layoutFor, matches, names, preview, suggest, type Layout, type Pages, type Saved } from '@/adapters/pdf/mapping'
import { settingsOnly, updateDevice, type DeviceFormat } from '@/adapters/storage/formats'
import { useMemo, useRef, useState } from 'react'
import { useStore } from 'zustand'
import type { createSession } from '@/app/session'
import { limits } from '@/adapters/pdf/extract'
import type { Field } from '@/adapters/pdf/rows'
import { Results } from './Results'

function initial(pages: Pages, saved: Saved[]) {
  const compatible = saved.filter(s => pages[0].some(line => matches(s,line)))
  const match = compatible.length === 1 ? compatible[0] : undefined
  const head = suggest(pages[0])
  return { draft: match ?? layoutFor(head,pages[0]), match, review: !match && saved.length > 0 }
}

export function Mapping({fileHash,pages,store,devices,onDevices}: {fileHash:string; devices: DeviceFormat[]; onDevices: (items:DeviceFormat[]) => void; pages: Pages; store: ReturnType<typeof createSession>}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const encrypted = useStore(store,s=>s.encrypted)
  const saved = useStore(store,s => s.formats)
  const [start] = useState(() => initial(pages,saved))
  const [draft,setDraft] = useState<Layout>(start.draft)
  const [selected,select] = useState(start.match?.id ?? '')
  const [remember,setRemember] = useState(!!start.match?.device)
  const [busy,setBusy] = useState(false)
  const [failure,setFailure] = useState(false)
  const [name,setName] = useState(start.match?.name ?? '')
  const [editing,edit] = useState(start.review)
  const [dirty,mark] = useState(false)
  const [focusLine,setFocusLine] = useState(0)
  const [page,setPage] = useState(0)
  const [checkLayout,setCheckLayout]=useState(false)
  const [manual,setManual]=useState(false)
  const stored=devices.filter(d=>!saved.some(s=>s.id===d.id)).map(d=>({...d,device:true}))
  const available=[...saved,...stored]
  const current = available.find(s => s.id === selected)
  const result = useMemo(() => preview(pages,draft,limits.rows),[pages,draft])
  const {original,rejected} = useMemo(()=>{
    // Keep readable balance discrepancies in reconciliation, even when hidden in preview.
    const rejected = result.review.filter(r=>r.issue !== 'Running balance mismatch')
    const key = (row:{page:number,line:number}) => row.page+':'+row.line
    const excluded = new Set(rejected.map(key))
    return {original:(result.original ?? []).filter(row=>!excluded.has(key(row))),rejected}
  },[result])
  const problem = result.error || result.issues.length > 0
  const unique = name.trim() && ![...saved,...devices].some(s => s.name.toLowerCase() === name.trim().toLowerCase() && s.id !== selected)
  const safeHeader = draft.headers.every(h => !/\d/.test(h)) && draft.headers.some(Boolean)
  const blocked = result.error || (remember && name.trim() && !/^[\p{L}\p{M} _-]+$/u.test(name.trim()) && "Use a generic label with letters only, without numbers or personal details.") || (!draft.date && "Choose a date format.") ||
    (!safeHeader && "Select a header without numbers.") ||
    (!name.trim() && "Enter a format name.") || (!unique && "Choose a unique format name.") ||
    (!result.rows.length && !result.review.length && result.issues[0])
  const lines = pages[page]
  const head = lines.find(line => matches(draft,line))
  const shift = head ? head[0].x - draft.positions[0] : 0
  function change(patch: Partial<Layout>) {
    setDraft({...draft,...patch})
    if(manual) setCheckLayout(true)
    mark(true)
    edit(true)
  }
  function choose(id: string) {
    const format = available.find(s => s.id === id)
    setRemember(!!format?.device)
    setFailure(false)
    select(id)
    setName(format?.name ?? '')
    const compatible=saved.find(s=>s.id===id && pages[0].some(line=>matches(s,line)))
    const needsReview=!!format && !compatible
    setManual(needsReview)
    setCheckLayout(needsReview)
    setPage(0)
    if(compatible) setDraft(compatible)
    else if(format) {
      const header=pages[0].find(line=>matches(draft,line))??suggest(pages[0])
      const {headers,positions}=layoutFor(header,pages[0])
      setDraft({...format,headers,positions})
    } else if(selected) setDraft(layoutFor(suggest(pages[0]),pages[0]))
    mark(needsReview)
    edit(true)
  }
  async function save(remove = false) {
    if (busy || (!remove && blocked)) return
    if (current) {
      const question = remove ? "Delete this format?" : current.device && !remember
        ? "Remove the saved copy and keep this format in the current session only?"
        : "Replace the selected format with a new version?"
      if (!window.confirm(question)) return
    }
    setBusy(true)
    setFailure(false)
    try {
      const next = {...draft,id:current?.id ?? crypto.randomUUID(),name:name.trim(),
        version:(current?.version ?? 0)+1,device:remember}
      const device = !remove && remember ? await settingsOnly(next) : undefined
      if (device || current?.device) {
        const updated = [...devices.filter(s => s.id !== next.id),...(device ? [device] : [])]
        if (encrypted) {
          if (!await store.getState().saveLayouts(updated)) throw Error()
        } else await updateDevice(next.id,current?.device ? current.version : 0,device)
        onDevices(updated)
      }
      store.getState().setFormats([...saved.filter(s => s.id !== next.id),...(remove ? [] : [next])])
      if (remove) choose("")
      else {
        select(next.id)
        setManual(false)
        setCheckLayout(false)
        mark(false)
        edit(false)
      }
    } catch {
      setFailure(true)
    } finally { setBusy(false) }
  }
  const reason = result.error || (!draft.date && 'Select a date format in the mapping.') ||
    (!original.length && (result.issues[0] || 'No transactions detected.'))
  const [term,setTerm]=useState('')
  const [finding,setFinding]=useState(false)
  const sections=[
    ...(available.length?[['format-picker','Saved formats']]:[]),
    ['pdf-source','Source PDF text & header'],
    ['column-editor','Map columns'],
    ['date-options','Date format & layout'],
    ...(result.review.length?[['excluded-lines','Excluded lines']]:[]),
    ...(result.rows.length?[['row-preview','Transaction preview & filters']]:[]),
    ['format-title','Save format & location']
  ].filter(([,label])=>label.toLowerCase().includes(term.trim().toLowerCase()))
  function jump(id:string) {
    setTerm('')
    if(['pdf-source','column-editor','date-options'].includes(id)) edit(true)
    requestAnimationFrame(()=>{
      const target=document.getElementById(id)
      if(target instanceof HTMLDetailsElement) target.open=true
      target?.focus({preventScroll:true})
      if(id!=='format-picker') target?.scrollIntoView({block:'start'})
    })
  }
  return <div className="mapping">
    <div className="import-bar">
      <strong>{original.length || result.rows.length} rows · {pages.length} {pages.length === 1 ? 'page' : 'pages'}</strong>
      <label className="saved-layout">Saved format<select id="format-picker" disabled={busy || !available.length} value={selected} onChange={e=>choose(e.target.value)}>
        <option value="">New format</option>
        {available.map(s=><option key={s.id} value={s.id}>{s.name} · v{s.version}</option>)}
      </select></label>
      <div className="jump" onFocus={()=>setFinding(true)}
        onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)) {setFinding(false);setTerm('')}}}>
        <input type="search" aria-label="Find section" placeholder="Find section…" value={term}
          onChange={e=>setTerm(e.target.value)} onKeyDown={e=>{
            if(e.key==='Enter' && sections.length) jump(sections[0][0])
            if(e.key==='Escape') e.currentTarget.blur()
          }}/>
        {finding && <div>
          {sections.map(([id,label])=><button key={id} type="button" onClick={()=>jump(id)}>{label}</button>)}
          {!sections.length && <p>No matching section</p>}
        </div>}
      </div>
      <button className="action" aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}>Review import →</button>
    </div>
    {manual && <div className="format-picker">
      <div>
        <p>Different header or spacing. Check the column boundaries and preview before importing.</p>
        <label className="check"><input type="checkbox" checked={!checkLayout} onChange={e=>setCheckLayout(!e.target.checked)}/>I checked this mapping against the PDF</label>
      </div>
    </div>}
    <dialog ref={dialog} className="approval-dialog" aria-labelledby="import-title">
      {reason || checkLayout ? <div className="incomplete">
        <h2 id="import-title">Import needs attention</h2>
        <p>{reason || 'Check the saved format against this PDF and confirm the mapping.'}</p>
        <button className="action" onClick={()=>{dialog.current?.close();edit(true)}}>Back to mapping</button>
      </div> :
        <Approval key={JSON.stringify(draft)} store={store} fileHash={fileHash} pages={pages}
          reverse={draft.reverse} rows={original} rejected={rejected} close={()=>dialog.current?.close()}
          highlight={(sourcePage,line)=>{
            dialog.current?.close()
            setPage(sourcePage-1)
            setFocusLine(line)
            edit(true)
            requestAnimationFrame(()=>document.getElementById("source-row")?.scrollIntoView({block:"center"}))
          }}/>}
    </dialog>
    <p role="status">{problem ? (result.review.length ? 'Some lines were excluded. Check the mapping and description alignment.' : 'Review mapping before using these rows.') :
      current && !dirty ? 'Using '+current.name+' · v'+current.version :
      start.review && !dirty ? 'No unique saved match. Review the suggested columns.' : 'Check the preview against your statement.'}</p>
    {result.error && <p role="alert">{result.error}</p>}
    {result.issues.length > result.review.length && <p role="alert">{result.issues[0]}</p>}
    {(result.review.length > 0) && <p role="status">
      {result.rows.length} preview rows · {result.review.length} require review · {result.metadata.length} metadata lines
      {result.review.length > 0 && " · Incomplete statement"}
    </p>}
    {result.review.length > 0 && <details id="excluded-lines" tabIndex={-1} className="issues">
      <summary>Excluded lines ({result.review.length})</summary>
      {result.review.map(row => <p key={row.page+"-"+row.line}>Page {row.page} · line {row.line} — {row.issue}</p>)}
    </details>}
    {!problem && <button onClick={() => edit(!editing)}>{editing ? 'Hide mapping' : 'Edit mapping'}</button>}
    {(editing || problem) && <>
      <div className="mapping-grid">
        <div>
          <h2 id="pdf-source" tabIndex={-1}>PDF text · page {page+1}</h2>
          <p>Select the first header line above the transactions.</p>
          <label>Source page<select value={page} onChange={e => setPage(Number(e.target.value))}>
            {pages.map((_,i) => <option key={i} value={i}>Page {i+1}</option>)}
          </select></label>
          <div className="sheet" role="region" aria-label="PDF text with column guides" tabIndex={0}>
            <svg viewBox="0 0 1000 1100" aria-hidden="true">
              {lines.map((line,i) => <g key={i}>
                {i+1 === focusLine && <rect id="source-row" x="0" y={line[0].y*1100-25} width="1000" height="34" fill="#70441a"/>}
                {line === head && <rect x="0" y={line[0].y*1100-28} width="1000" height="34" fill="#294872"/>}
                {line.map((t,j) => <text key={j} x={t.x*1000} y={t.y*1100}
                  textLength={t.width*1000} lengthAdjust="spacingAndGlyphs"
                  fontSize={Math.max(9,t.height*900)}>{t.text}</text>)}
              </g>)}
              {draft.cuts.map((x,i) => <line key={i} x1={(x+shift)*1000} x2={(x+shift)*1000}
                y1="0" y2="1100" stroke="#ffb784" strokeWidth="2" strokeDasharray="7 4"/>)}
            </svg>
          </div>
          <div className="source" role="region" aria-label="PDF text lines" tabIndex={0}>
            {lines.map((line,i) => <button key={i} aria-pressed={matches(draft,line)}
              onClick={() => {
                const layout=layoutFor(line,lines)
                change(manual?{headers:layout.headers,positions:layout.positions}:layout)
              }}>
              {line.map((t,j) => <span key={j}><b>{Math.round(t.x*100)}%</b> {t.text}</span>)}
            </button>)}
          </div>
        </div>
        <div>
          <h2 id="column-editor" tabIndex={-1}>Column mapping</h2>
          <p>End % sets the right edge. Use + or − to adjust columns.</p>
          {draft.fields.map((role,i) => <div key={i} className="binding">
            <label>{i+1} · {head?.filter(t => t.x+t.width/2-shift >= (draft.cuts[i-1] ?? 0) && t.x+t.width/2-shift < (draft.cuts[i] ?? 1)).map(t => t.text).join(' ') || 'Column'}
              <select aria-label={'Field '+(i+1)} value={role} onChange={e =>
                change({fields:draft.fields.map((f,j) => i===j ? e.target.value as Field : f)})}>
                {Object.entries(names).map(([field,label]) => <option key={field} value={field}>{label}</option>)}
              </select>
            </label>
            {i < draft.cuts.length && <label>End %
              <input type="number" min="0.1" max="99.9" step="0.1" aria-label={'Boundary '+(i+1)}
                value={Math.round(draft.cuts[i]*1000)/10}
                onChange={e => change({cuts:draft.cuts.map((x,j) => i===j ? Number(e.target.value)/100 : x)})}/>
            </label>}
            <button aria-label={'Split column '+(i+1)} onClick={() => {
              const cuts = [...draft.cuts], fields = [...draft.fields]
              cuts.splice(i,0,((cuts[i-1] ?? 0)+(cuts[i] ?? 1))/2)
              fields.splice(i+1,0,'ignore')
              change({cuts,fields})
            }}>+</button>
            {i < draft.cuts.length && <button aria-label={'Remove boundary '+(i+1)} onClick={() =>
              change({cuts:draft.cuts.filter((_,j) => j!==i),fields:draft.fields.filter((_,j) => j!==i+1)})}>−</button>}
          </div>)}
        </div>
      </div>
      <div className="options" id="date-options" tabIndex={-1}>
        <label>Date format<select value={draft.date} onChange={e => change({date:e.target.value})}>
          <option value="">Choose format</option>{formats.map(f => <option key={f}>{f}</option>)}
        </select></label>
        <label>Rows in PDF<select value={Number(draft.reverse)} onChange={e => change({reverse:e.target.value==='1'})}>
          <option value="0">Oldest first</option><option value="1">Newest first</option>
        </select></label>
        <label>Header height<select value={draft.skip} onChange={e => change({skip:Number(e.target.value)})}>
          {[0,1,2].map(n => <option key={n} value={n}>{n+1} lines</option>)}
        </select></label>
        <label><input type="checkbox" checked={draft.wrap} onChange={e => change({wrap:e.target.checked})}/> Merge wrapped descriptions</label>
        {draft.wrap && <>
          <label>Date and amount position<select value={draft.alignment ?? 'auto'}
            onChange={e => change({alignment:e.target.value as Layout['alignment']})}>
            <option value="auto">Automatic spacing</option>
            <option value="first">First line</option>
            <option value="middle">Middle line</option>
            <option value="last">Last line</option>
          </select></label>
          <label>Text at top of next page<select value={draft.pageBreak ?? "auto"}
            onChange={e => change({pageBreak:e.target.value as Layout["pageBreak"]})}>
            <option value="auto">Detect automatically</option>
            <option value="previous">Append to previous payment</option>
            <option value="next">Prepend to next payment</option>
            <option value="separate">Keep separate</option>
          </select></label>
          <label><input type="checkbox" checked={!!draft.compact} onChange={e => change({compact:e.target.checked})}/> Join line breaks without spaces</label>
        </>}
        {draft.fields.includes('amount') && !draft.fields.includes('direction') &&
          <label><input type="checkbox" checked={draft.invert} onChange={e => change({invert:e.target.checked})}/> Positive means debit</label>}
      </div>
    </>}
    {result.rows.length > 0 && <div id="row-preview" tabIndex={-1}><Results key={JSON.stringify(draft)+result.rows.length} rows={result.rows} pageCount={pages.length}/></div>}
    <h2 id="format-title" tabIndex={-1}>Statement formats</h2>
    <fieldset disabled={busy}>
      <legend>Save location</legend>
      <label><input type="radio" name="scope" checked={!remember} onChange={() => setRemember(false)}/> This session only</label>
      <label><input type="radio" name="scope" checked={remember} onChange={() => setRemember(true)}/> {encrypted ? "Save in vault" : "Remember on this device"}</label>
      <p>{remember && encrypted ? "Name and layout are encrypted with this vault." : remember ? "Only the name and layout are saved. Use a generic name visible to anyone using this profile." : "Cleared on refresh or session end."}</p>
    <div className="options">
      <label>Format name<input autoComplete="off" value={name} maxLength={48} onChange={e => setName(e.target.value)}/></label>
      <button disabled={!!blocked || checkLayout} aria-describedby="save-info" onClick={() => void save()}>{current ? 'Update format' : 'Save this format'}</button>
      {current && <button onClick={() => void save(true)}>Delete format</button>}
    </div>
    </fieldset>
    {failure && <p role="alert">Could not change the format. Check browser storage or reload to see changes made in another tab.</p>}
    {current && !dirty && <p>Saved {current.device ? encrypted ? "in this vault" : "on this device" : "in this session"} · {current.name} · v{current.version}</p>}
    <p id="save-info" role="status">{blocked || "Layout only. No transactions saved."}</p>

  </div>
}

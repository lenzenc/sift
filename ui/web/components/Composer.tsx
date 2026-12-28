import { useEffect, useRef, useState } from 'react'
import { post, postForm } from '../api.ts'
import { useApp } from '../context.ts'
import { Icon } from './bits.tsx'

type Mode = 'note' | 'link' | 'transcript'
const HINT: Record<Mode, string> = {
  note: 'What’s on your mind?', link: 'Paste a URL and optional context…', transcript: 'Paste a meeting transcript, or drop the file…',
}
const DRAFT = 'sift-draft'
const stored = (key: string, fallback: string) => { try { return localStorage.getItem(key) ?? fallback } catch { return fallback } }
const store = (key: string, v: string) => { try { localStorage.setItem(key, v) } catch { /* private window */ } }

export function Composer() {
  const { state, act, say, refresh, openDrawer } = useApp()
  const [mode, setMode] = useState<Mode>('note')
  const [text, setText] = useState(() => stored(DRAFT, ''))
  const [files, setFiles] = useState<File[]>([])
  const [auto, setAuto] = useState(() => stored('sift-auto', 'yes') === 'yes')
  const [fullPage, setFullPage] = useState(false)
  const [project, setProject] = useState(state.selected)
  const [date, setDate] = useState('')
  const [title, setTitle] = useState('')
  const [suggested, setSuggested] = useState({ title: '', slug: '' })
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const picker = useRef<HTMLInputElement>(null)

  useEffect(() => setProject(state.selected), [state.selected])
  useEffect(() => store(DRAFT, text), [text])
  const firstFile = files[0]?.name
  useEffect(() => {
    if (!text.trim() && !firstFile) return setSuggested({ title: '', slug: '' })
    let current = true
    const t = setTimeout(() => {
      // Only the start matters for a title, so a long transcript is not sent on every key press.
      post<{ title: string; slug: string }>('/api/suggest', { text: (title || text).slice(0, 2000), file: firstFile })
        .then(s => { if (current) setSuggested(s) }, () => {})
    }, 250)
    return () => { current = false; clearTimeout(t) }
  }, [text, title, firstFile])

  const add = (list: FileList | File[]) => setFiles(f => [...f, ...list])
  const page = mode === 'link' && fullPage
  const empty = !text.trim() && !files.length

  async function save() {
    if (busy || empty) return
    setBusy(true)
    const done = await act(async () => {
      if (page) {
        await post('/api/capture-page', { text, process: auto, project })
        openDrawer()
        return 'Saving the page. Progress is in Activity.'
      }
      const form = new FormData()
      form.append('note', new Blob([JSON.stringify({ text, title, date, project, link: mode === 'link', process: auto })], { type: 'application/json' }))
      for (const f of files) form.append('file', f)
      const r = await postForm<{ path: string; warning?: string; job?: string }>('/api/capture', form)
      if (r.warning) throw Object.assign(new Error(r.warning), { saved: true })
      return `Saved ${r.path}.${r.job ? ' Processing it now.' : ''}`
    })
    setBusy(false)
    refresh()
    if (!done) return
    say(done)
    setText(''); setFiles([]); setTitle(''); setDate('')
  }

  return (
    <div className={`card composer ${over ? 'over' : ''}`}
      onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); add(e.dataTransfer.files) }}>
      <div className="flex" role="tablist">
        {(['note', 'link', 'transcript'] as Mode[]).map(m => (
          <button key={m} role="tab" aria-selected={m === mode} className={`tab ${m === mode ? 'on' : ''}`} onClick={() => setMode(m)}>
            <Icon name={m} /> {m[0].toUpperCase() + m.slice(1)}
          </button>
        ))}
        {!page && <button className="tab end" onClick={() => picker.current!.click()}><Icon name="file" /> Attach</button>}
        <input ref={picker} type="file" multiple hidden onChange={e => { add([...e.target.files!]); e.target.value = '' }} />
      </div>
      <textarea aria-label="Text to capture" value={text} placeholder={HINT[mode]} rows={mode === 'transcript' ? 9 : 4}
        onChange={e => setText(e.target.value)}
        onPaste={e => { if (e.clipboardData.files.length && !e.clipboardData.getData('text/plain')) { e.preventDefault(); add(e.clipboardData.files) } }}
        onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void save() }} />
      {files.length > 0 && !page && (
        <div className="flex wrap">{files.map((f, i) => (
          <span className="chip" key={i}>{f.name}<button aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}>×</button></span>
        ))}</div>
      )}
      {!empty && !page && (
        <div className="flex titleline"><input aria-label="Title" value={title} placeholder={suggested.title || 'Title'} onChange={e => setTitle(e.target.value)} />
          <code>{suggested.slug && `raw/…-${suggested.slug}.md`}</code></div>
      )}
      <div className="flex bar wrap">
        <label><input type="checkbox" checked={auto} onChange={e => { setAuto(e.target.checked); store('sift-auto', e.target.checked ? 'yes' : 'no') }} /> Auto-process</label>
        {mode === 'link' && <label title="Claude downloads the page and checks that its content is really there"><input type="checkbox" checked={fullPage} onChange={e => setFullPage(e.target.checked)} /> Save the page too</label>}
        <select aria-label="Project" value={project} onChange={e => setProject(e.target.value)}>
          <option value="">No project</option>
          {state.projects.filter(p => p.active || p.slug === project).map(p => <option key={p.slug} value={p.slug}>{p.title}</option>)}
        </select>
        {!page && <label title="Only if it happened on another day">Happened on <input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>}
        <button className="primary end" disabled={busy || empty} onClick={() => void save()}>{busy ? 'Saving…' : 'Capture  ↗'}</button>
      </div>
    </div>
  )
}

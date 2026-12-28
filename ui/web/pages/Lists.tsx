import { useEffect, useState } from 'react'
import type { Hit } from '../../shared.ts'
import { load, post } from '../api.ts'
import { Icon, NoteRow } from '../components/bits.tsx'
import { active, pageHref, useApp } from '../context.ts'

export function Inbox() {
  const { state, jobs, act, openDrawer } = useApp()
  const [picked, setPicked] = useState<string[]>([])
  const chosen = picked.filter(p => state.inbox.some(n => n.path === p))
  const busy = jobs.some(j => j.origin === 'process' && active(j))
  const run = (files: string[]) => act(async () => { await post('/api/process', { files }); setPicked([]); openDrawer() })
  return (
    <>
      <div className="flex head"><h1>Inbox</h1>
        {state.inbox.length > 0 && <button className="primary end" disabled={busy} onClick={() => void run(chosen)}>
          {busy ? 'Processing…' : chosen.length ? `Process ${chosen.length} selected` : `Process all ${state.inbox.length}`}</button>}</div>
      {state.inbox.map(n => (
        <NoteRow key={n.path} note={n} projects={state.projects}>
          <input type="checkbox" aria-label={`Select ${n.title}`} checked={picked.includes(n.path)}
            onChange={e => setPicked(e.target.checked ? [...picked, n.path] : picked.filter(p => p !== n.path))} />
        </NoteRow>
      ))}
      {!state.inbox.length && <p>Inbox is clear.</p>}
    </>
  )
}

export function Wiki() {
  const { state } = useApp()
  return (
    <>
      <h1>Wiki</h1>
      {state.topics.map(t => (
        <div className="row" key={t.path}><a className="flex grow" href={pageHref(t.path)}><span className="ico link"><Icon name="wiki" /></span>
          <span className="grow"><b>{t.title}</b><small>{t.about}</small></span><small>{t.sources} source{t.sources !== 1 && 's'}</small></a></div>
      ))}
      {!state.topics.length && <p>No topics yet. They appear when notes are processed.</p>}
    </>
  )
}

export function Archive() {
  const { state } = useApp()
  return (
    <>
      <h1>Archive</h1>
      <p className="muted">Every processed note, exactly as captured. Nothing here is ever changed.</p>
      {state.archive.map(n => <NoteRow key={n.path} note={n} projects={state.projects} />)}
      {!state.archive.length && <p>No originals yet.</p>}
    </>
  )
}

export function Search({ query }: { query: string }) {
  const { act, state } = useApp()
  const [hits, setHits] = useState<Hit[]>()
  useEffect(() => {
    let current = true
    const t = setTimeout(() => void act(() => load<Hit[]>(`/api/search?q=${encodeURIComponent(query)}`)).then(h => { if (current && h) setHits(h) }), 150)
    return () => { current = false; clearTimeout(t) }
    // Search again when the repository changes.
  }, [query, state])
  return (
    <>
      <h1>Search results</h1>
      {hits?.map(h => (
        <div className="row" key={h.path}><a className="grow" href={pageHref(h.path)}><b>{h.title}</b><small>{h.path}</small><span className="excerpt">{h.excerpt}</span></a></div>
      ))}
      {hits && !hits.length && <p>No matches. <a href={`#/ask/${encodeURIComponent(query)}`}>Ask Claude instead</a></p>}
    </>
  )
}

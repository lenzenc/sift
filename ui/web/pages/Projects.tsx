import { useEffect, useState } from 'react'
import type { Page } from '../../shared.ts'
import { load, post } from '../api.ts'
import { Confirm, Md } from '../components/bits.tsx'
import { useApp } from '../context.ts'

export function Projects() {
  const { state, act, openDrawer } = useApp()
  const [name, setName] = useState('')
  const [why, setWhy] = useState('')
  const create = () => act(async () => {
    await post('/api/project', { command: 'create', text: why.trim() ? `${name.trim()}: ${why.trim()}` : name })
    setName(''); setWhy(''); openDrawer()
  })
  return (
    <>
      <h1>Projects</h1>
      <form className="card flex wrap" onSubmit={e => { e.preventDefault(); void create() }}>
        <input className="field" aria-label="Project name" placeholder="New project" value={name} onChange={e => setName(e.target.value)} />
        <input className="field grow" aria-label="What it is for" placeholder="What is it for?" value={why} onChange={e => setWhy(e.target.value)} />
        <button className="primary" disabled={!name.trim()}>Create</button>
      </form>
      {state.projects.map(p => (
        <div className="row" key={p.slug}><a className="grow" href={`#/project/${p.slug}`}><b>{p.title}</b>
          <small>{[p.status, p.openActions ? `${p.openActions} open action${p.openActions > 1 ? 's' : ''}` : '', p.slug === state.selected ? 'Selected' : ''].filter(Boolean).join('  ·  ')}</small></a><span>›</span></div>
      ))}
      {!state.projects.length && <p>No projects yet.</p>}
    </>
  )
}

export function Project({ slug }: { slug: string }) {
  const { state, act, refresh, openDrawer } = useApp()
  const project = state.projects.find(p => p.slug === slug)
  const [tab, setTab] = useState('README')
  const [page, setPage] = useState<Page>()
  const [decision, setDecision] = useState('')
  const open = project?.pages.find(p => p.name === tab) ?? project?.pages[0]
  useEffect(() => {
    if (!open) return
    let current = true
    void act(() => load<Page>(`/api/page?path=${encodeURIComponent(open.path)}`)).then(p => { if (current && p) setPage(p) })
    return () => { current = false }
  }, [open?.path, state])
  if (!project) return <p>There is no project called {slug}.</p>
  const run = (command: string, text = '') => act(async () => { await post('/api/project', { command, slug, text }); openDrawer(); return true })
  const selected = state.selected === slug
  const waiting = state.inbox.filter(n => n.project === slug).length
  return (
    <div className="reader">
      <small className="kicker">Project · {project.status}</small>
      <h1>{project.title}</h1>
      <div className="flex wrap">
        <button className={selected ? 'tab on' : 'ghost'} onClick={() => void act(async () => { await post('/api/select', { slug: selected ? '' : slug }); refresh() })}>
          {selected ? 'Selected for new captures ×' : 'Select for new captures'}</button>
        <button className="ghost" onClick={() => void run('status')}>Status</button>
        <button className="ghost" onClick={() => void run('recap')}>Last week</button>
        {project.active && <Confirm label="Complete" sure="Mark as completed?" onYes={() => void run('archive')} />}
      </div>
      {waiting > 0 && <p className="muted">{waiting} note{waiting > 1 && 's'} for this project still in the <a href="#/inbox">inbox</a>.</p>}
      {project.active && (
        <form className="card flex gap" onSubmit={async e => { e.preventDefault(); if (await run('decision', decision)) setDecision('') }}>
          <input className="field grow" aria-label="Decision" placeholder="Record a decision, with the reason…" value={decision} onChange={e => setDecision(e.target.value)} />
          <button className="primary" disabled={!decision.trim()}>Record</button>
        </form>
      )}
      <div className="flex wrap gap" role="tablist">{project.pages.map(p => (
        <button key={p.path} role="tab" aria-selected={p === open} className={`tab ${p === open ? 'on' : ''}`} onClick={() => setTab(p.name)}>
          {p.name === 'README' ? 'Overview' : p.name[0].toUpperCase() + p.name.slice(1)}</button>
      ))}</div>
      {page && open && page.path === open.path && <Md text={page.text} from={page.path} noTitle />}
    </div>
  )
}

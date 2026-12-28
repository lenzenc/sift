import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Job, State } from '../shared.ts'
import { followJobs, load } from './api.ts'
import { Activity } from './components/Activity.tsx'
import { Icon, type IconName } from './components/bits.tsx'
import { active, Context, type Ctx } from './context.ts'
import { Ask } from './pages/Ask.tsx'
import { History } from './pages/History.tsx'
import { Home } from './pages/Home.tsx'
import { Archive, Inbox, Search, Wiki } from './pages/Lists.tsx'
import { PageView } from './pages/PageView.tsx'
import { Project, Projects } from './pages/Projects.tsx'

const NAV: [string, IconName][] = [['Home', 'home'], ['Inbox', 'inbox'], ['Wiki', 'wiki'], ['Archive', 'archive'], ['Projects', 'projects'], ['Ask', 'ask'], ['History', 'history']]
const readHash = () => location.hash.replace(/^#\/?/, '').split('/').map(p => { try { return decodeURIComponent(p) } catch { return p } })

export function App() {
  const [state, setState] = useState<State>()
  const [jobs, setJobs] = useState<Job[]>([])
  const [route, setRoute] = useState(readHash)
  const [query, setQuery] = useState('')
  const [drawer, setDrawer] = useState(false)
  const [up, setUp] = useState(true)
  const [message, setMessage] = useState<{ text: string; bad: boolean }>()
  const [thread, setThread] = useState<string[]>(() => { try { return JSON.parse(sessionStorage.getItem('sift-thread') ?? '[]') } catch { return [] } })
  useEffect(() => { try { sessionStorage.setItem('sift-thread', JSON.stringify(thread)) } catch { /* private window */ } }, [thread])
  const statuses = useRef(new Map<string, string>())

  const say = useCallback((text: string, bad = false) => setMessage({ text, bad }), [])
  const act = useCallback(async <T,>(work: () => Promise<T>) => {
    try { return await work() } catch (e) { say((e as Error).message, true) }
  }, [say])
  const refresh = useCallback(() => void act(async () => setState(await load<State>('/api/state'))), [act])
  const openDrawer = useCallback(() => setDrawer(true), [])

  useEffect(() => {
    refresh()
    const onHash = () => { setRoute(readHash()); setQuery(''); scrollTo(0, 0) }
    addEventListener('hashchange', onHash)
    // Notes can also change outside the app: in a terminal or an editor.
    addEventListener('focus', refresh)
    const off = followJobs(j => {
      setJobs(list => list.some(x => x.id === j.id) ? list.map(x => x.id === j.id ? j : x) : [j, ...list])
      const before = statuses.current.get(j.id)
      statuses.current.set(j.id, j.status)
      if (before !== j.status && j.kind === 'write' && !active(j)) refresh()
      if (before !== j.status && j.status === 'waiting') setDrawer(true)
    }, setUp)
    return () => { off(); removeEventListener('hashchange', onHash); removeEventListener('focus', refresh) }
  }, [refresh])
  useEffect(() => {
    if (!message || message.bad) return
    const t = setTimeout(() => setMessage(undefined), 6000)
    return () => clearTimeout(t)
  }, [message])

  const ctx = useMemo<Ctx | undefined>(() => state && { state, jobs, refresh, act, say, openDrawer }, [state, jobs, refresh, act, say, openDrawer])
  if (!ctx || !state) return <p className="loading">{message?.text ?? 'Opening your notes…'}</p>

  const [name = '', ...rest] = route
  const at = name === 'page' ? { raw: 'inbox', wiki: 'wiki', archive: 'archive', projects: 'projects' }[rest[0]] : name === 'project' ? 'projects' : name || 'home'
  const running = jobs.filter(j => j.origin !== 'ask' && active(j))
  const needsYou = running.some(j => j.status === 'waiting')
  const pages: Record<string, () => React.ReactNode> = {
    '': () => <Home />, home: () => <Home />, inbox: () => <Inbox />, wiki: () => <Wiki />, archive: () => <Archive />, projects: () => <Projects />,
    project: () => <Project key={rest[0]} slug={rest[0]} />, page: () => <PageView path={rest.join('/')} />, history: () => <History />,
    ask: () => <Ask initial={rest.join('/')} thread={thread} setThread={setThread} />,
  }
  return (
    <Context value={ctx}>
      <nav className="side" aria-label="Main">
        <a className="brand" href="#/home"><img src="/icon.svg" width="34" height="34" alt="" />Sift</a>
        {NAV.map(([label, icon]) => (
          <a key={label} href={`#/${label.toLowerCase()}`} className={at === label.toLowerCase() && !query ? 'sel' : ''} aria-current={at === label.toLowerCase() ? 'page' : undefined}>
            <Icon name={icon} />{label}{label === 'Inbox' && state.inbox.length > 0 && <span className="end">{state.inbox.length}</span>}</a>
        ))}
        {state.projects.some(p => p.active) && <small className="pin">Projects</small>}
        {state.projects.filter(p => p.active).slice(0, 8).map(p => (
          <a className={`pin ${name === 'project' && rest[0] === p.slug ? 'sel' : ''}`} key={p.slug} href={`#/project/${p.slug}`}>{p.slug === state.selected ? '◆' : '◇'}<span>{p.title}</span></a>
        ))}
        <footer title={state.root}><i className={`dot ${up ? 'done' : 'failed'}`} /> {up ? state.root.split('/').slice(-2).join('/') : 'Server not running'}</footer>
      </nav>
      <main>
        <header className="flex"><label className="flex grow">⌕ <input type="search" aria-label="Search" placeholder="Search notes, topics and transcripts…" value={query} onChange={e => setQuery(e.target.value)} /></label>
          <button className={`tab ${running.length ? 'on' : ''}`} aria-expanded={drawer} onClick={() => setDrawer(!drawer)}>
            {running.length > 0 && <i className={`dot ${needsYou ? 'waiting' : 'running'}`} />} {needsYou ? 'Claude needs you' : running.length ? `Working on ${running.length}` : 'Activity'}</button></header>
        <article>
          {state.dirty.length > 0 && !running.length && <div className="warn">There are uncommitted changes outside the inbox, so processing is paused: {state.dirty.slice(0, 4).map(f => <code key={f}>{f} </code>)}{state.dirty.length > 4 && `and ${state.dirty.length - 4} more`}</div>}
          {message && <div role="status" className={`msg ${message.bad ? 'bad' : ''}`}>{message.text}<button aria-label="Dismiss" onClick={() => setMessage(undefined)}>×</button></div>}
          {query.trim() ? <Search query={query} /> : (pages[name] ?? pages[''])()}
        </article>
      </main>
      {drawer && <Activity onClose={() => setDrawer(false)} />}
    </Context>
  )
}

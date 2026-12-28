import { useEffect, useState } from 'react'
import type { Page } from '../../shared.ts'
import { load, post } from '../api.ts'
import { keepLines, Md } from '../components/bits.tsx'
import { pageHref, useApp } from '../context.ts'

const AREA: Record<string, string> = { wiki: 'Wiki', projects: 'Project', archive: 'Archive · original note', raw: 'Inbox' }

export function PageView({ path }: { path: string }) {
  const { state, act, openDrawer } = useApp()
  const [page, setPage] = useState<Page>()
  const [error, setError] = useState('')
  useEffect(() => {
    let current = true
    load<Page>(`/api/page?path=${encodeURIComponent(path)}`).then(
      p => { if (current) { setPage(p); setError('') } },
      (e: Error) => { if (current) setError(e.message) })
    return () => { current = false }
  }, [path, state])
  if (error) {
    // A note keeps its name when it is processed, so an inbox link can follow it.
    const moved = state.archive.find(n => n.path === path.replace(/^raw\//, 'archive/'))
    return moved ? <p>This note has been processed. <a href={pageHref(moved.path)}>Open the original</a></p> : <p className="bad">{error}</p>
  }
  if (!page || page.path !== path) return null
  const area = path.split('/')[0]
  return (
    <div className="reader">
      <div className="flex"><small className="kicker">{AREA[area]}</small><code className="end">{path}</code></div>
      <h1>{page.title}</h1>
      {area === 'raw' && <button className="primary" onClick={() => void act(async () => { await post('/api/process', { files: [path] }); openDrawer() })}>Process this note</button>}
      {area === 'raw' || area === 'archive' ? <Original text={page.text} path={path} /> : <Md text={page.text} from={path} noTitle />}
      {page.usedBy.length > 0 && <div className="gap"><h2>{area === 'archive' ? 'Used in' : 'Linked from'}</h2>
        <div className="flex wrap">{page.usedBy.map(u => <a className="tab on" key={u.path} href={pageHref(u.path)}>{u.title} ↗</a>)}</div></div>}
    </div>
  )
}

/** Originals can be read as formatted text or exactly as they were captured. */
function Original({ text, path }: { text: string; path: string }) {
  const [exact, setExact] = useState(false)
  const lines = text.split('\n')
  let i = lines[0].startsWith('# ') ? 1 : 0
  const head: string[] = []
  while (i && /^(Captured|Date|Source|Project|Action|Status):/.test(lines[i] ?? '')) head.push(lines[i++])
  return (
    <>
      <div className="flex wrap muted gap">{head.map(h => <span key={h}>{h}</span>)}
        <button className="ghost end" onClick={() => setExact(!exact)}>{exact ? 'Formatted' : 'Exact text'}</button></div>
      {exact ? <pre className="exact">{text}</pre> : <Md text={keepLines(lines.slice(i).join('\n'))} from={path} />}
    </>
  )
}

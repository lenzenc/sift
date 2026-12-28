import { useEffect, useState } from 'react'
import type { Commit, UndoCheck } from '../../shared.ts'
import { load, post } from '../api.ts'
import { Confirm } from '../components/bits.tsx'
import { active, useApp } from '../context.ts'

export function History() {
  const { state, jobs, act, say, refresh, openDrawer } = useApp()
  const [data, setData] = useState<{ commits: Commit[]; undo: UndoCheck }>()
  const [lint, setLint] = useState<{ clean: boolean; report: string }>()
  const [open, setOpen] = useState<{ sha: string; text: string }>()
  const busy = jobs.some(j => j.kind === 'write' && active(j))
  useEffect(() => {
    let current = true
    void act(async () => {
      const [h, l] = await Promise.all([load<{ commits: Commit[]; undo: UndoCheck }>('/api/history'), load<{ clean: boolean; report: string }>('/api/lint')])
      if (current) { setData(h); setLint(l) }
    })
    return () => { current = false }
  }, [state])
  const show = (sha: string) => open?.sha === sha ? setOpen(undefined)
    : void act(async () => setOpen({ sha, text: (await load<{ text: string }>(`/api/commit/${sha}`)).text }))
  return (
    <>
      <h1>History</h1>
      {lint && <div className="card"><div className="flex"><h2>Health check</h2>
        {!lint.clean && <button className="primary end" disabled={busy} onClick={() => void act(async () => { await post('/api/lint-fix'); openDrawer() })}>Fix with Claude</button>}</div>
        <pre className="report">{lint.report.trim()}</pre></div>}
      <h2 className="gap">Passes and captures</h2>
      {data?.commits.map(c => (
        <div key={c.sha}>
          <div className="row"><button className="grow" aria-expanded={open?.sha === c.sha} onClick={() => show(c.sha)}><b>{c.subject.replace(/^sift: /, '')}</b><small>{c.date}  ·  {c.sha.slice(0, 7)}</small></button>
            {data.undo.ok && data.undo.sha === c.sha && <Confirm label="Undo" disabled={busy} sure="Undo this pass? Its notes return to the inbox." onYes={() => void act(async () => {
              await post('/api/undo', { sha: c.sha }); say('Undone. The notes are back in the inbox.'); refresh()
            })} />}</div>
          {open?.sha === c.sha && <pre className="diff">{open.text.split('\n').map((l, i) => <span key={i} className={/^\+(?!\+\+)/.test(l) ? 'add' : /^-(?!--)/.test(l) ? 'del' : ''}>{l + '\n'}</span>)}</pre>}
        </div>
      ))}
      {data && !data.commits.length && <p>No passes yet.</p>}
    </>
  )
}

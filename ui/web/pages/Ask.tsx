import { useEffect, useRef, useState } from 'react'
import type { Job } from '../../shared.ts'
import { post } from '../api.ts'
import { Md } from '../components/bits.tsx'
import { active, useApp } from '../context.ts'

export function Ask({ initial, thread, setThread }: { initial: string; thread: string[]; setThread(ids: string[]): void }) {
  const { jobs, act } = useApp()
  const [text, setText] = useState(initial)
  const end = useRef<HTMLDivElement>(null)
  const turns = thread.map(id => jobs.find(j => j.id === id)).filter(j => !!j)
  const busy = turns.some(active)
  useEffect(() => setText(t => initial || t), [initial])
  // Braces matter: scrollIntoView can return a promise, which React would take for a cleanup function.
  useEffect(() => { void end.current?.scrollIntoView({ block: 'nearest' }) }, [turns.length])
  const ask = () => act(async () => {
    const session = turns.findLast(j => j.status === 'done')?.sessionId
    const job = await post<Job>('/api/ask', { question: text, sessionId: session })
    setThread([...thread, job.id]); setText('')
  })
  return (
    <div className="reader">
      <div className="flex head"><h1>Ask your notes</h1>{turns.length > 0 && !busy && <button className="ghost end" onClick={() => setThread([])}>New conversation</button>}</div>
      {turns.map(j => (
        <div className="turn" key={j.id}>
          <p className="question">{j.label}</p>
          {j.status !== 'done' && active(j) && <div className="muted flex"><i className="dot running" />{j.steps.at(-1) ?? 'Starting…'}
            <button className="ghost end" onClick={() => void act(() => post(`/api/jobs/${j.id}/stop`))}>Stop</button></div>}
          {j.error ? <pre className="bad">{j.error}</pre> : <Md text={j.text} />}
          {j.status === 'stopped' && <p className="muted">Stopped.</p>}
        </div>
      ))}
      <div ref={end} />
      <form className="card" onSubmit={e => { e.preventDefault(); if (!busy && text.trim()) void ask() }}>
        <textarea aria-label="Question" rows={2} value={text} placeholder={turns.length ? 'Ask a follow-up…' : 'What do my notes say about…'} onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!busy && text.trim()) void ask() } }} />
        <div className="flex bar"><span>Answers come only from your files. Nothing is changed.</span><button className="primary end" disabled={busy || !text.trim()}>Ask</button></div>
      </form>
    </div>
  )
}

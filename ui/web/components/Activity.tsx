import { useState } from 'react'
import type { Job, Pending } from '../../shared.ts'
import { post } from '../api.ts'
import { active, useApp } from '../context.ts'
import { keepLines, Md } from './bits.tsx'

const STATUS = { queued: 'Waiting its turn', running: 'Working', waiting: 'Needs you', done: 'Done', failed: 'Failed', stopped: 'Stopped' }

export function Activity({ onClose }: { onClose(): void }) {
  const { jobs } = useApp()
  const list = jobs.filter(j => j.origin !== 'ask')
  return (
    <aside className="drawer" aria-label="Activity">
      <div className="flex"><h2>Activity</h2><button className="end close" aria-label="Close" onClick={onClose}>×</button></div>
      {!list.length && <p className="muted">What Claude Code does for you shows up here.</p>}
      {list.map((j, i) => <JobCard key={j.id} job={j} open={i === 0 || active(j)} />)}
    </aside>
  )
}

function JobCard({ job, open }: { job: Job; open: boolean }) {
  const { act } = useApp()
  const [shown, setShown] = useState<boolean>()
  const expanded = job.pending ? true : shown ?? open
  return (
    <div className="card job">
      <button className="flex wide" aria-expanded={expanded} onClick={() => setShown(!expanded)}>
        <i className={`dot ${job.status}`} /><b className="grow">{job.label}</b><small>{STATUS[job.status]}</small>
      </button>
      {expanded && <>
        {job.steps.length > 0 && <details open={active(job)}><summary>{job.steps.length} step{job.steps.length > 1 && 's'}</summary>
          <ol>{job.steps.slice(active(job) ? -6 : 0).map((s, i) => <li key={i}>{s}</li>)}</ol></details>}
        {job.error ? <pre className="bad">{job.error}</pre> : job.text && <Md text={keepLines(job.text)} />}
        {job.pending && <PendingCard key={job.pending.id} job={job} pending={job.pending} />}
        {job.leftover.length > 0 && !active(job) && job.status !== 'done' && (
          <div className="warn">This run left uncommitted changes:<ul>{job.leftover.slice(0, 12).map(f => <li key={f}><code>{f}</code></li>)}</ul>
            <button className="primary" onClick={() => void act(() => post(`/api/jobs/${job.id}/reply`, { text: 'You were stopped partway. Check git status, then finish the job.' }))}>Continue</button></div>
        )}
        <div className="flex">
          {active(job) && <button className="ghost" onClick={() => void act(() => post(`/api/jobs/${job.id}/stop`))}>Stop</button>}
          {!!job.cost && <small className="end" title="Claude Code’s own estimate at API prices">≈ ${job.cost.toFixed(2)}</small>}
        </div>
        {!active(job) && job.sessionId && <Reply job={job} />}
      </>}
    </div>
  )
}

function Reply({ job }: { job: Job }) {
  const { act } = useApp()
  const [text, setText] = useState('')
  return (
    <form className="flex reply" onSubmit={async e => { e.preventDefault(); if (await act(() => post(`/api/jobs/${job.id}/reply`, { text }))) setText('') }}>
      <input aria-label="Reply" placeholder="Reply to Claude…" value={text} onChange={e => setText(e.target.value)} />
      <button className="ghost" disabled={!text.trim()}>Send</button>
    </form>
  )
}

function PendingCard({ job, pending }: { job: Job; pending: Pending }) {
  const { act } = useApp()
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const [other, setOther] = useState<Record<string, string>>({})
  const answer = (value: boolean | Record<string, string>) => void act(() => post(`/api/jobs/${job.id}/answer`, { pending: pending.id, value }))
  if (pending.type === 'approval') return (
    <div className="warn"><b>Allow this {pending.tool} step?</b><pre>{pending.detail}</pre>
      <div className="flex"><button className="primary" onClick={() => answer(true)}>Allow once</button><button className="ghost" onClick={() => answer(false)}>Decline</button></div></div>
  )
  const questions = pending.questions ?? []
  const valueOf = (q: string) => [...(picked[q] ?? []), other[q]?.trim()].filter(Boolean).join(', ')
  return (
    <div className="warn">
      {questions.map(q => (
        <fieldset key={q.question}><legend>{q.question}</legend>
          {q.options.map(o => {
            const on = picked[q.question]?.includes(o.label) ?? false
            return <label key={o.label}><input type={q.multiSelect ? 'checkbox' : 'radio'} name={q.question} checked={on} onChange={() => {
              const now = picked[q.question] ?? []
              setPicked({ ...picked, [q.question]: q.multiSelect ? (on ? now.filter(x => x !== o.label) : [...now, o.label]) : [o.label] })
              if (!q.multiSelect) setOther({ ...other, [q.question]: '' })
            }} /> {o.label}{o.description && <small>{o.description}</small>}</label>
          })}
          <input aria-label={`Another answer to: ${q.question}`} placeholder="Something else…" value={other[q.question] ?? ''} onChange={e => {
            setOther({ ...other, [q.question]: e.target.value })
            if (!q.multiSelect) setPicked({ ...picked, [q.question]: [] })
          }} />
        </fieldset>
      ))}
      <button className="primary" disabled={questions.some(q => !valueOf(q.question))}
        onClick={() => answer(Object.fromEntries(questions.map(q => [q.question, valueOf(q.question)])))}>Answer</button>
    </div>
  )
}

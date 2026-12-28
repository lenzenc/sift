// Queue of Claude runs. Runs that write go one at a time, together with the
// server's own commits. Runs that only read start straight away.
import { randomUUID } from 'node:crypto'
import type { Job } from '../shared.ts'
import { runClaude } from './claude.ts'
import { changes, outsideRaw } from './git.ts'
import { UserError } from './repo.ts'

type Runner = typeof runClaude
interface Live { abort: AbortController; answer?: (v: boolean | Record<string, string>) => void }

export class Jobs {
  readonly list: Job[] = []
  private live = new Map<string, Live>()
  private listeners = new Set<(job: Job) => void>()
  private tail: Promise<unknown> = Promise.resolve()
  private root: string
  private runner: Runner

  constructor(root: string, runner: Runner = runClaude) { this.root = root; this.runner = runner }

  /** Run something that writes to the repository when nothing else is. */
  exclusive<T>(work: () => Promise<T>): Promise<T> {
    const next = this.tail.then(work)
    this.tail = next.catch(() => {})
    return next
  }

  subscribe(fn: (job: Job) => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn) } }
  private emit(job: Job) { for (const fn of this.listeners) fn(job) }

  get(id: string): Job {
    const job = this.list.find(j => j.id === id)
    if (!job) throw new UserError('That run is no longer available.')
    return job
  }

  start(spec: { kind: Job['kind']; origin: Job['origin']; label: string; prompt: string; sessionId?: string; continues?: boolean; context?: string }): Job {
    const job: Job = {
      id: randomUUID(), kind: spec.kind, origin: spec.origin, label: spec.label, sessionId: spec.sessionId,
      status: 'queued', steps: [], text: '', leftover: [], started: Date.now(),
    }
    this.list.unshift(job)
    this.list.splice(50)
    this.live.set(job.id, { abort: new AbortController() })
    this.emit(job)
    const work = () => this.execute(job, spec.prompt, spec.continues ?? false, spec.context)
    void (spec.kind === 'write' ? this.exclusive(work) : work())
    return job
  }

  private async execute(job: Job, prompt: string, continues: boolean, context?: string) {
    if (context) this.contexts.set(job.id, context)
    const live = this.live.get(job.id)!
    const { abort } = live
    try {
      if (abort.signal.aborted) return
      // A pass stages everything, so unrelated changes would end up in its commit.
      if (job.kind === 'write' && !continues) {
        const dirty = outsideRaw(await changes(this.root))
        if (dirty.length) throw new UserError(`Uncommitted changes would be mixed into this run. Commit or finish them first:\n${dirty.join('\n')}`)
      }
      job.status = 'running'
      this.emit(job)
      const r = await this.runner(this.root, job.kind, prompt, job.sessionId, abort, {
        onSession: id => { job.sessionId = id; this.emit(job) },
        onStep: s => { job.steps.push(s); this.emit(job) },
        onText: t => { job.text = t; this.emit(job) },
        ask: (p, signal) => new Promise(resolve => {
          const settle = (v: boolean | Record<string, string>) => {
            signal.removeEventListener('abort', cancel)
            abort.signal.removeEventListener('abort', cancel)
            live.answer = undefined
            job.pending = undefined
            if (!abort.signal.aborted) job.status = 'running'
            this.emit(job)
            next?.()
            resolve(v)
          }
          const cancel = () => settle(false)
          // Tools can ask in parallel; show one card at a time.
          let next: (() => void) | undefined
          const show = () => {
            if (signal.aborted || abort.signal.aborted) return settle(false)
            job.pending = { ...p, id: randomUUID() }
            job.status = 'waiting'
            live.answer = settle
            signal.addEventListener('abort', cancel)
            abort.signal.addEventListener('abort', cancel)
            this.emit(job)
          }
          const turn = this.cards.get(job.id) ?? Promise.resolve()
          this.cards.set(job.id, turn.then(() => new Promise<void>(done => { next = done; show() })))
        }),
      }, context)
      job.text = r.text
      job.cost = r.cost
      job.status = r.ok ? 'done' : 'failed'
      if (!r.ok) job.error = r.text
    } catch (e) {
      job.status = 'failed'
      job.error = (e as Error).message
    } finally {
      if (abort.signal.aborted) { job.status = 'stopped'; job.error = undefined }
      job.pending = undefined
      if (job.kind === 'write' && job.sessionId) job.leftover = await changes(this.root).catch(() => [])
      this.live.delete(job.id)
      this.cards.delete(job.id)
      this.emit(job)
    }
  }
  private cards = new Map<string, Promise<void>>()
  /** What the app told Claude besides the owner's words; a reply needs it again. */
  private contexts = new Map<string, string>()

  stop(id: string) {
    const job = this.get(id)
    this.live.get(id)?.abort.abort()
    if (job.status === 'queued') { job.status = 'stopped'; this.emit(job) }
  }

  answer(id: string, pendingId: string, value: boolean | Record<string, string>) {
    const job = this.get(id)
    const answer = this.live.get(id)?.answer
    if (!answer || job.pending?.id !== pendingId) throw new UserError('That question is no longer open.')
    answer(value)
  }

  /** Send a message to the session of a run that has ended. */
  reply(id: string, text: string): Job {
    const job = this.get(id)
    if (!job.sessionId || this.live.has(id)) throw new UserError('This run cannot take a reply right now.')
    job.leftover = []
    this.emit(job)
    return this.start({
      kind: job.kind, origin: job.origin, label: `Reply: ${text.slice(0, 60)}`, sessionId: job.sessionId, continues: true,
      context: this.contexts.get(id),
      // Never let a reply start a slash command such as /reset.
      prompt: text.trimStart().startsWith('/') ? `My reply: ${text}` : text,
    })
  }
}

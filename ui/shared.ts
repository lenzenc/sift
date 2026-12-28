// Types used by both the server and the browser.
export type Kind = 'note' | 'link' | 'transcript' | 'file'

export interface NoteInfo {
  path: string
  title: string
  kind: Kind
  captured: string
  project: string
  /** Pages whose text links to this note. */
  usedBy: { path: string; title: string }[]
}
export interface TopicInfo { path: string; title: string; about: string; sources: number }
export interface ProjectInfo {
  slug: string; path: string; title: string; status: string; active: boolean; purpose: string
  openActions: number; pages: { path: string; name: string }[]
}
export interface Question { text: string; path: string; title: string }
export interface Graph {
  nodes: { id: string; title: string; project: boolean; weight: number }[]
  edges: [string, string][]
}
export interface State {
  root: string
  selected: string
  inbox: NoteInfo[]
  archive: NoteInfo[]
  topics: TopicInfo[]
  projects: ProjectInfo[]
  questions: Question[]
  graph: Graph
  /** Uncommitted paths outside raw/. They block runs that write. */
  dirty: string[]
}
export interface Page { path: string; title: string; text: string; usedBy: { path: string; title: string }[] }
export interface Hit { path: string; title: string; excerpt: string }

export type JobStatus = 'queued' | 'running' | 'waiting' | 'done' | 'failed' | 'stopped'
export interface AskedQuestion {
  question: string; header: string; multiSelect?: boolean
  options: { label: string; description?: string }[]
}
export interface Pending {
  id: string
  type: 'approval' | 'question'
  tool: string
  detail: string
  questions?: AskedQuestion[]
}
export interface Job {
  id: string
  kind: 'write' | 'read'
  /** Which screen started it: ask answers are shown on the Ask page. */
  origin: 'process' | 'project' | 'lint' | 'capture' | 'ask'
  label: string
  status: JobStatus
  sessionId?: string
  steps: string[]
  text: string
  error?: string
  cost?: number
  pending?: Pending
  /** Uncommitted paths left behind by a run that did not finish. */
  leftover: string[]
  started: number
}
export interface Commit { sha: string; date: string; subject: string }
export interface UndoCheck { ok: boolean; reason: string; sha: string; subject: string }

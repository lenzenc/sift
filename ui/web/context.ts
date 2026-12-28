import { createContext, useContext } from 'react'
import type { Job, State } from '../shared.ts'

export interface Ctx {
  state: State
  jobs: Job[]
  refresh(): void
  /** Run an action and show its failure, if any. Resolves to undefined on failure. */
  act<T>(work: () => Promise<T>): Promise<T | undefined>
  say(text: string, bad?: boolean): void
  openDrawer(): void
}
export const Context = createContext<Ctx>(null!)
export const useApp = () => useContext(Context)
export const active = (j: Job) => ['queued', 'running', 'waiting'].includes(j.status)
export const pageHref = (path: string) => '#/page/' + path.split('/').map(encodeURIComponent).join('/')

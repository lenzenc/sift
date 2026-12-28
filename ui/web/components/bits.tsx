import { useState, type ReactNode } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Kind, NoteInfo, Project } from './types.ts'
import { assetUrl } from '../api.ts'
import { pageHref } from '../context.ts'

const PATHS = {
  home: 'M3 10L12 3L21 10V21H15V14H9V21H3Z',
  inbox: 'M2 14L6 4H18L22 14V20H2ZM2 14H8L10 17H14L16 14H22',
  wiki: 'M12 6Q8 3 2 5V20Q8 18 12 21Q16 18 22 20V5Q16 3 12 6V21',
  archive: 'M2 4H22V9H2ZM4 9V21H20V9M10 13H14',
  projects: 'M2 5H9L12 8H22V20H2Z',
  ask: 'M3 4H21V17H12L7 21V17H3ZM8 9H16M8 13H13',
  history: 'M12 7V12L16 14M3 12A9 9 0 1 0 6 5L3 8M3 3V8H8',
  note: 'M5 3H15L20 8V21H5ZM9 12H16M9 16H14',
  link: 'M9 14L15 8M10 7L13 4A5 5 0 0 1 20 11L17 14M14 17L11 20A5 5 0 0 1 4 13L7 10',
  transcript: 'M3 10V14M7 6V18M12 2V22M17 7V17M21 10V14',
  file: 'M20 11L12 19A5 5 0 0 1 5 12L13 4A3 3 0 0 1 18 9L10 17A1 1 0 0 1 8 15L15 8',
}
export type IconName = keyof typeof PATHS
export const Icon = ({ name }: { name: IconName }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
)
const KIND: Record<Kind, string> = { note: 'Note', link: 'Link', transcript: 'Transcript', file: 'File' }

export function NoteRow({ note, projects, children }: { note: NoteInfo; projects: Project[]; children?: ReactNode }) {
  const inbox = note.path.startsWith('raw/')
  const project = projects.find(p => p.slug === note.project)?.title ?? note.project
  const where = inbox ? ['In inbox', project] : note.usedBy.map(u => u.title.replace(/^(\w+) — .*/, '$1')).slice(0, 4)
  return (
    <div className="row">
      {children}
      <a className="flex grow" href={pageHref(note.path)}>
        <span className={`ico ${note.kind}`}><Icon name={note.kind} /></span>
        <span className="grow"><b>{note.title}</b><small>{[KIND[note.kind], note.captured, ...where].filter(Boolean).join('  ·  ')}</small></span>
        <span aria-hidden="true">›</span>
      </a>
    </div>
  )
}

/** Resolve a link written in a page to a repository path. */
export function resolve(from: string, href: string): string {
  const parts = from.split('/').slice(0, -1)
  for (const p of href.split('#')[0].split('/')) {
    if (p === '..') parts.pop()
    else if (p !== '.' && p !== '') parts.push(decodeURIComponent(p))
  }
  return parts.join('/')
}

/** Keep single line breaks, which Markdown would otherwise join. */
export const keepLines = (text: string) => text.replace(/([^\n])\n(?=[^\n])/g, '$1  \n')

/** Markdown with working links. HTML in the text is shown as text and never run. */
export function Md({ text, from = '', noTitle }: { text: string; from?: string; noTitle?: boolean }) {
  return (
    <div className="md">
      <Markdown remarkPlugins={[remarkGfm]} components={{
        h1: ({ children }) => noTitle ? null : <h1>{children}</h1>,
        a: ({ href = '', children }) => {
          if (/^https?:|^mailto:/i.test(href)) return <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>
          let path = ''
          try { path = resolve(from, href) } catch { /* not a usable link */ }
          if (path.startsWith('raw/assets/')) return <Asset path={path}>{children}</Asset>
          if (/^(wiki|projects|archive|raw)\/.+\.md$/.test(path)) return <a href={pageHref(path)}>{children}</a>
          return <span>{children}</span>
        },
        img: ({ src = '', alt }) => {
          const path = typeof src === 'string' && !/^\w+:/.test(src) ? resolve(from, src) : ''
          return path.startsWith('raw/assets/') ? <Asset path={path}>{alt || path}</Asset> : <span>[picture: {alt || String(src)}]</span>
        },
      }}>{text}</Markdown>
    </div>
  )
}

function Asset({ path, children }: { path: string; children: ReactNode }) {
  const url = assetUrl(path)
  return (
    <>
      <a href={url} target="_blank" rel="noreferrer noopener">{children}</a>
      {/\.(png|jpe?g|gif|webp)$/i.test(path) && <a href={url} target="_blank" rel="noreferrer noopener"><img src={url} alt={path.split('/').pop()} loading="lazy" /></a>}
    </>
  )
}

/** A button that asks once more before doing something that is hard to take back. */
export function Confirm({ label, sure, onYes, className = 'ghost', disabled }: { label: string; sure: string; onYes(): void; className?: string; disabled?: boolean }) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <button className={className} disabled={disabled} onClick={() => setAsking(true)}>{label}</button>
  return <span className="flex confirm">{sure}<button className="primary" onClick={() => { setAsking(false); onYes() }}>Yes</button><button className="ghost" onClick={() => setAsking(false)}>No</button></span>
}

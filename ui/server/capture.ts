// Saves input to raw/ exactly as given, in the layout of .claude/rules/raw-and-archive.md.
import fs from 'node:fs'
import path from 'node:path'
import { commitFiles } from './git.ts'
import { projectSlugs, UserError } from './repo.ts'

export interface CaptureInput {
  text: string
  title?: string
  /** The day it happened, when that was not today. */
  date?: string
  project?: string
  link?: boolean
  files?: { name: string; data: Uint8Array }[]
}

export function today(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const words = (s: string) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
const FILLER = new Set('a an and are as at be but for from i in is it my of on or so that the this to was we with'.split(' '))

export function slugOf(title: string): string {
  const all = words(title)
  const strong = all.filter(w => !FILLER.has(w))
  let w = (strong.length >= 2 ? strong : all).map(x => x.slice(0, 30)).slice(0, 5)
  if (w.length < 2) w = [...w, 'note']
  // A name starting with adr- would be read as an architecture decision draft.
  if (w[0] === 'adr') w = ['about', ...w].slice(0, 5)
  return w.join('-')
}

export function titleFrom(input: CaptureInput): string {
  const line = input.text.split(/\r?\n/).map(l => l.replace(/^[#>*\-\s]+/, '').trim()).find(Boolean) ?? ''
  const url = /^https?:\/\/(\S+)/.exec(line)
  if (url) return url[1].replace(/^www\./, '').replace(/[?#].*$/, '').replace(/\/$/, '').slice(0, 70)
  const sentence = /^(\S+ .{8,58}?)[.!?](?= )/.exec(line)
  if (sentence) return sentence[1]
  if (line) return line.length <= 60 ? line : line.slice(0, 60).replace(/\s+\S*$/, '') + '…'
  return path.parse(input.files?.[0]?.name ?? 'Note').name.replace(/[-_]+/g, ' ')
}

function free(taken: (name: string) => boolean, stem: string, ext: string): string {
  for (let n = 1; ; n++) {
    const name = stem + (n > 1 ? `-${n}` : '') + ext
    if (!taken(name)) return name
  }
}

/** Returns the note's path. The files stay on disk even if the commit fails. */
export async function capture(root: string, input: CaptureInput): Promise<{ path: string; warning?: string }> {
  const files = input.files ?? []
  if (!input.text.trim() && !files.length) throw new UserError('Nothing to capture yet.')
  const url = /^\s*(https?:\/\/\S+)/i.exec(input.text)?.[1]
  if (input.link && !url) throw new UserError('Start with an http or https address.')
  if (input.date && !/^\d{4}-\d\d-\d\d$/.test(input.date)) throw new UserError('The date is not valid.')
  if (input.project && !projectSlugs(root).includes(input.project)) throw new UserError(`There is no project called ${input.project}`)

  const day = today()
  const title = (input.title?.trim() || titleFrom(input)).replace(/\s+/g, ' ')
  const written: string[] = []
  const has = (dir: string) => (name: string) => fs.existsSync(path.join(root, dir, name))

  const links = files.map(f => {
    const { name: stem, ext } = path.parse(path.basename(f.name))
    const safeExt = ext.toLowerCase().replace(/[^.a-z0-9]/g, '')
    const name = free(has('raw/assets'), words(stem).join('-').slice(0, 80) || 'file', safeExt)
    fs.writeFileSync(path.join(root, 'raw/assets', name), f.data, { flag: 'wx' })
    written.push(`raw/assets/${name}`)
    return `[${name}](../raw/assets/${name})`
  })

  const source = input.link ? url : files.map(f => path.basename(f.name).replace(/\s+/g, ' ')).join(', ')
  const head = [`# ${title}`, `Captured: ${day}`]
  if (input.date && input.date !== day) head.push(`Date: ${input.date}`)
  if (source) head.push(`Source: ${source}`)
  if (input.project) head.push(`Project: ${input.project}`)
  const text = input.text.trim() ? input.text : ''
  let body = [links.join('\n'), text].filter(Boolean).join('\n\n')
  if (!body.endsWith('\n')) body += '\n'

  const name = free(n => has('raw')(n) || has('archive')(n), `${day}-${slugOf(title)}`, '.md')
  fs.writeFileSync(path.join(root, 'raw', name), head.join('\n') + '\n\n' + body, { flag: 'wx' })
  written.push(`raw/${name}`)
  try {
    await commitFiles(root, written, `sift: capture ${name}`)
  } catch (e) {
    return { path: `raw/${name}`, warning: `Saved, but not committed: ${(e as Error).message}` }
  }
  return { path: `raw/${name}` }
}

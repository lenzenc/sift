// Reads the Sift repository. Nothing in this file writes.
import fs from 'node:fs'
import path from 'node:path'
import type { Graph, Hit, Kind, NoteInfo, Page, ProjectInfo, Question, State, TopicInfo } from '../shared.ts'

export const AREAS = ['raw', 'wiki', 'projects', 'archive']

export class UserError extends Error {}

/** Turn a repository-relative path into an absolute one, or refuse. */
export function safePath(root: string, rel: string): string {
  const parts = rel.split('/')
  if (!AREAS.includes(parts[0]) || parts.some(p => p === '' || p.startsWith('.') || p.includes('\\') || p.includes('\0')))
    throw new UserError(`Not a path in this repository: ${rel}`)
  const abs = path.join(root, ...parts)
  let real: string
  try { real = fs.realpathSync(abs) } catch { throw new UserError(`${rel} does not exist`) }
  // Symbolic links must not lead out of the folder they appear to be in.
  const area = fs.realpathSync(path.join(root, parts[0]))
  if (!real.startsWith(area + path.sep)) throw new UserError(`Not a path in this repository: ${rel}`)
  return real
}

function mdFiles(root: string, dir: string, deep = false): string[] {
  let entries: fs.Dirent[]
  try { entries = fs.readdirSync(path.join(root, dir), { withFileTypes: true }) } catch { return [] }
  const out: string[] = []
  for (const e of entries) {
    if (e.name.startsWith('.')) continue
    const rel = `${dir}/${e.name}`
    if (e.isFile() && e.name.endsWith('.md')) out.push(rel)
    else if (deep && e.isDirectory()) out.push(...mdFiles(root, rel, true))
  }
  return out.sort()
}

const read = (root: string, rel: string) => fs.readFileSync(path.join(root, rel), 'utf8')

export function titleOf(text: string, rel: string): string {
  return /^# +(.+)$/m.exec(text)?.[1].trim() || path.basename(rel, '.md')
}

/** Header fields of a captured note: `Key: value` lines directly under the title. */
export function header(text: string): { fields: Record<string, string>; body: string } {
  const lines = text.split(/\r?\n/)
  const fields: Record<string, string> = {}
  if (!lines[0]?.startsWith('# ')) return { fields, body: text }
  let i = 1
  for (; i < lines.length; i++) {
    const m = /^(Captured|Date|Source|Project|Action|Status): *(.*)$/.exec(lines[i])
    if (!m) break
    fields[m[1]] = m[2].trim()
  }
  return { fields, body: lines.slice(i).join('\n').trim() }
}

export function kindOf(fields: Record<string, string>, body: string): Kind {
  if (/^https?:\/\//.test(fields.Source ?? '') || /^https?:\/\/\S+$/.test(body)) return 'link'
  const speakers = body.match(/^(\[?[\d:]+\]? *)?[A-Z][\w .'-]{0,30}: \S/gm)?.length ?? 0
  if (speakers >= 3) return 'transcript'
  if (/\]\(\.\.\/raw\/assets\//.test(body)) return 'file'
  return 'note'
}

/** Relative link targets in a page, as repository-relative paths. Code is skipped. */
export function linksIn(text: string, rel: string): string[] {
  const prose = text.replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, '').replace(/`[^`\n]*`/g, '')
  const out = new Set<string>()
  for (const m of prose.matchAll(/\]\(\s*<?([^)\s>]+)>?[^)]*\)/g)) {
    if (/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(m[1])) continue
    let target = m[1].split('#')[0]
    try { target = decodeURIComponent(target) } catch { /* keep as written */ }
    out.add(path.posix.normalize(path.posix.join(path.posix.dirname(rel), target)))
  }
  return [...out]
}

export function section(text: string, name: string): string[] {
  const lines = text.split(/\r?\n/)
  const from = lines.findIndex(l => l.trim() === `## ${name}`)
  if (from < 0) return []
  const rest = lines.slice(from + 1)
  const to = rest.findIndex(l => l.startsWith('## '))
  return (to < 0 ? rest : rest.slice(0, to)).filter(l => l.startsWith('- ')).map(l => l.slice(2).trim())
}

export function selectedProject(root: string): string {
  try { return fs.readFileSync(path.join(root, '.current-project'), 'utf8').split('\n')[0].trim() } catch { return '' }
}

export function selectProject(root: string, slug: string) {
  const file = path.join(root, '.current-project')
  if (!slug) return fs.rmSync(file, { force: true })
  if (!projectSlugs(root).includes(slug)) throw new UserError(`There is no project called ${slug}`)
  fs.writeFileSync(file, slug + '\n')
}

export function projectSlugs(root: string): string[] {
  return mdFiles(root, 'projects', true).filter(p => /^projects\/[^/]+\/README\.md$/.test(p)).map(p => p.split('/')[1])
}

const PAGE_ORDER = ['README', 'requirements', 'architecture', 'decisions', 'actions', 'milestones', 'risks', 'meetings']

export function readState(root: string, dirty: string[]): State {
  const pages = [...mdFiles(root, 'wiki').filter(p => p !== 'wiki/index.md'), ...mdFiles(root, 'projects', true)]
    .map(p => { const text = read(root, p); return { path: p, text, title: titleOf(text, p), links: linksIn(text, p) } })
  const usedBy = (target: string) => pages.filter(p => p.links.includes(target)).map(p => ({ path: p.path, title: p.title }))

  const notes = (dir: string): NoteInfo[] => mdFiles(root, dir).map(p => {
    const text = read(root, p)
    const { fields, body } = header(text)
    return {
      path: p, title: titleOf(text, p), kind: kindOf(fields, body), project: fields.Project ?? '',
      captured: fields.Captured ?? /^\d{4}-\d\d-\d\d/.exec(path.basename(p))?.[0] ?? '', usedBy: usedBy(p),
    }
  }).reverse()

  const about = new Map<string, string>()
  try {
    for (const m of read(root, 'wiki/index.md').matchAll(/^- \[.+?\]\(\.\/([^)]+)\) — (.+)$/gm)) about.set('wiki/' + m[1], m[2])
  } catch { /* no index yet */ }
  const topics: TopicInfo[] = pages.filter(p => p.path.startsWith('wiki/')).map(p => ({
    path: p.path, title: p.title, about: about.get(p.path) ?? '', sources: section(p.text, 'Sources').length,
  })).sort((a, b) => a.title.localeCompare(b.title))

  const projects: ProjectInfo[] = projectSlugs(root).map(slug => {
    const own = pages.filter(p => p.path.startsWith(`projects/${slug}/`))
    const readme = own.find(p => p.path === `projects/${slug}/README.md`)!
    const status = /^\*\*Status:\*\* *(.+)$/m.exec(readme.text)?.[1].trim() ?? ''
    const purpose = readme.text.split(/\r?\n## /)[0].split(/\r?\n/).slice(1).filter(l => l.trim() && !l.startsWith('**Status')).join(' ')
    const top = own.filter(p => p.path.split('/').length === 3 || p.path.endsWith('/adr/index.md'))
      .map(p => ({ path: p.path, name: p.path.endsWith('/adr/index.md') ? 'ADRs' : path.basename(p.path, '.md') }))
    const rank = (n: string) => (PAGE_ORDER.indexOf(n) + 1) || 99
    return {
      slug, path: readme.path, title: readme.title, status, active: !status.startsWith('Completed'), purpose,
      openActions: own.find(p => p.path.endsWith('/actions.md'))?.text.match(/^- \[ \] /gm)?.length ?? 0,
      pages: top.sort((a, b) => rank(a.name) - rank(b.name)),
    }
  }).sort((a, b) => Number(b.active) - Number(a.active) || a.title.localeCompare(b.title))

  const questions: Question[] = pages.flatMap(p =>
    section(p.text, 'Open Questions').map(text => ({ text, path: p.path, title: p.title })))

  return {
    root, selected: selectedProject(root), inbox: notes('raw'), archive: notes('archive'),
    topics, projects, questions, dirty, graph: graphOf(pages),
  }
}

/** One node per topic and per project; a project's pages all count as the project. */
function graphOf(pages: { path: string; title: string; text: string; links: string[] }[]): Graph {
  const idOf = (p: string) => p.startsWith('projects/') ? `projects/${p.split('/')[1]}/README.md` : p
  const known = new Set(pages.map(p => p.path))
  const nodes = pages.filter(p => idOf(p.path) === p.path).map(p => ({
    id: p.path, title: p.title, project: p.path.startsWith('projects/'), weight: section(p.text, 'Sources').length,
  }))
  const ids = new Set(nodes.map(n => n.id))
  const edges = new Map<string, [string, string]>()
  for (const p of pages) for (const l of p.links) {
    const pair = [idOf(p.path), idOf(l)].sort() as [string, string]
    if (known.has(l) && pair[0] !== pair[1] && pair.every(x => ids.has(x))) edges.set(pair.join('\n'), pair)
  }
  return { nodes, edges: [...edges.values()] }
}

export function readPage(root: string, rel: string): Page {
  if (!rel.endsWith('.md')) throw new UserError('Only Markdown pages can be opened here')
  const text = fs.readFileSync(safePath(root, rel), 'utf8')
  const all = [...mdFiles(root, 'wiki').filter(p => p !== 'wiki/index.md'), ...mdFiles(root, 'projects', true)]
  const usedBy = all.filter(p => p !== rel).map(p => ({ p, t: read(root, p) }))
    .filter(x => linksIn(x.t, x.p).includes(rel)).map(x => ({ path: x.p, title: titleOf(x.t, x.p) }))
  return { path: rel, title: titleOf(text, rel), text, usedBy }
}

/** Every word must appear. Title matches come first, then wiki and projects before originals. */
export function search(root: string, query: string): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const order = ['wiki', 'projects', 'raw', 'archive']
  return order.flatMap(a => mdFiles(root, a, a === 'projects')).flatMap(p => {
    const text = read(root, p)
    const low = text.toLowerCase()
    if (!words.every(w => low.includes(w))) return []
    const title = titleOf(text, p)
    const lines = text.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('# '))
      .map(l => l.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^- (\[[ x]\] )?/, ''))
    const line = lines.find(l => words.some(w => l.toLowerCase().includes(w))) ?? ''
    const at = Math.max(0, Math.min(...words.map(w => line.toLowerCase().indexOf(w)).filter(i => i >= 0), 1e9) - 80)
    return [{ path: p, title, excerpt: line ? (at && at < 1e8 ? '…' : '') + line.slice(at < 1e8 ? at : 0).slice(0, 240) : '',
      score: words.every(w => title.toLowerCase().includes(w)) ? 0 : 1 }]
  }).sort((a, b) => a.score - b.score).slice(0, 80).map(({ score: _, ...h }) => h)
}

// HTTP routes. A local server that can start an agent must refuse other websites,
// so every request is checked for host, origin and a token that changes per launch.
import fs from 'node:fs'
import path from 'node:path'
import { timingSafeEqual } from 'node:crypto'
import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { capture, slugOf, titleFrom, type CaptureInput } from './capture.ts'
import * as git from './git.ts'
import type { Jobs } from './jobs.ts'
import { projectSlugs, readPage, readState, safePath, search, selectProject, UserError } from './repo.ts'

const IMAGE: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
}
const STATIC: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml' }
const MAX_UPLOAD = 100 * 1024 * 1024

export function createApp(o: { root: string; dist: string; port: number; token: string; jobs: Jobs }) {
  const { root, jobs } = o
  const app = new Hono()
  const hosts = [`127.0.0.1:${o.port}`, `localhost:${o.port}`]
  const tokenOk = (t = '') => t.length === o.token.length && timingSafeEqual(Buffer.from(t), Buffer.from(o.token))

  app.use('*', async (c, next) => {
    if (!hosts.includes(c.req.header('host') ?? '')) return c.text('Unknown host', 403)
    const origin = c.req.header('origin')
    if (origin && !hosts.some(h => origin === `http://${h}`)) return c.text('Unknown origin', 403)
    await next()
    c.header('X-Content-Type-Options', 'nosniff')
    c.header('Referrer-Policy', 'no-referrer')
    c.header('Cache-Control', 'no-store')
    if (!c.res.headers.has('Content-Security-Policy'))
      c.header('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
  })
  app.use('/api/*', async (c, next) => {
    // Images cannot send a header, so assets may carry the token in the address.
    const t = c.req.header('x-sift-token') ?? (c.req.path === '/api/asset' ? c.req.query('t') : '')
    if (!tokenOk(t)) return c.json({ error: 'This page is from an earlier launch. Reload it.' }, 401)
    await next()
  })
  app.onError((e, c) => {
    if (!(e instanceof UserError)) console.error(e)
    return c.json({ error: e.message }, e instanceof UserError ? 400 : 500)
  })

  app.get('/api/state', async c => c.json(readState(root, git.outsideRaw(await git.changes(root)))))
  app.get('/api/page', c => c.json(readPage(root, c.req.query('path') ?? '')))
  app.get('/api/search', c => c.json(search(root, c.req.query('q') ?? '')))
  app.get('/api/asset', c => {
    const rel = c.req.query('path') ?? ''
    if (!rel.startsWith('raw/assets/')) throw new UserError('Not an attached file')
    const file = safePath(root, rel)
    const ext = path.extname(file).toLowerCase()
    // Anything that is not a plain picture or PDF is shown as text, so a saved web page cannot run here.
    const type = IMAGE[ext] ?? (ext === '.pdf' ? 'application/pdf' : 'text/plain; charset=utf-8')
    return c.body(fs.readFileSync(file), 200, { 'Content-Type': type, 'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'" })
  })
  app.get('/api/history', async c => c.json({ commits: await git.history(root), undo: await git.undoCheck(root) }))
  app.get('/api/commit/:sha', async c => c.json({ text: await git.showCommit(root, c.req.param('sha')) }))
  app.get('/api/lint', async c => c.json(await git.lint(root)))

  app.post('/api/suggest', async c => {
    const b = await c.req.json<{ text: string; file?: string }>()
    const title = titleFrom({ text: b.text, files: b.file ? [{ name: b.file, data: new Uint8Array() }] : [] })
    return c.json({ title, slug: slugOf(title) })
  })

  const processNotes = (files: string[]) => {
    for (const f of files) {
      if (!/^raw\/[^/]+\.md$/.test(f) || /["\r\n]/.test(f)) throw new UserError(`Not an inbox note: ${f}`)
      safePath(root, f)
    }
    return jobs.start({
      kind: 'write', origin: 'process',
      label: files.length ? `Process ${files.length === 1 ? path.basename(files[0], '.md') : `${files.length} notes`}` : 'Process the inbox',
      prompt: `/process ${files.map(f => f.includes(' ') ? `"${f}"` : f).join(' ')}`.trim(),
    })
  }

  // The note travels as JSON, because form fields would have their line endings rewritten.
  app.post('/api/capture', async c => {
    if (Number(c.req.header('content-length') ?? 0) > MAX_UPLOAD) throw new UserError('Files may total at most 100 MB.')
    const form = await c.req.formData()
    const meta = JSON.parse(await (form.get('note') as unknown as Blob).text()) as CaptureInput & { process?: boolean }
    const files = await Promise.all((form.getAll('file') as unknown as File[])
      .map(async f => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })))
    const saved = await jobs.exclusive(() => capture(root, { ...meta, files }))
    const job = meta.process && !saved.warning ? processNotes([saved.path]) : undefined
    return c.json({ ...saved, job: job?.id })
  })
  app.post('/api/capture-page', async c => {
    const b = await c.req.json<{ text: string; process?: boolean; project?: string }>()
    const m = /^\s*(https?:\/\/\S+)\s*([\s\S]*)$/i.exec(b.text)
    if (!m) throw new UserError('Start with an http or https address.')
    if (b.project && !projectSlugs(root).includes(b.project)) throw new UserError('There is no such project.')
    const context = [
      b.project ? `The owner chose the project "${b.project}" for this capture.` : 'The owner chose no project for this capture, so leave out the Project: line even if one is selected.',
      b.process ? 'The owner also asked for the note to be processed: run /process on that one file after the capture commit.' : '',
    ].join(' ')
    return c.json(jobs.start({
      kind: 'write', origin: 'capture', label: `Save page ${m[1].slice(0, 60)}`,
      prompt: `/capture ${m[1]} --full${m[2] ? ` ${m[2]}` : ''}`, context,
    }))
  })
  app.post('/api/process', async c => c.json(processNotes((await c.req.json<{ files?: string[] }>()).files ?? [])))

  app.post('/api/select', async c => {
    selectProject(root, (await c.req.json<{ slug: string }>()).slug)
    return c.json({ ok: true })
  })
  app.post('/api/project', async c => {
    const b = await c.req.json<{ command: string; slug?: string; text?: string }>()
    const writes = ['create', 'decision', 'archive'].includes(b.command)
    if (!writes && !['status', 'recap', 'actions'].includes(b.command)) throw new UserError('Unknown project command')
    if (b.command !== 'create' && !projectSlugs(root).includes(b.slug ?? '')) throw new UserError('Choose a project first.')
    const text = b.text?.trim() ?? ''
    if (['create', 'decision'].includes(b.command) && !text) throw new UserError('Write something first.')
    const prompt = b.command === 'create' ? `/project create ${text}`
      : b.command === 'decision' ? `/project decision ${text}`
      : `/project ${b.command} ${b.slug}`
    return c.json(jobs.start({
      kind: writes ? 'write' : 'read', origin: 'project', prompt,
      // Kept out of the prompt, because the owner's words are archived exactly as sent.
      context: b.command === 'decision' ? `The owner is on the page of the project "${b.slug}" and this decision is for that project, whichever one is selected.` : undefined,
      label: `Project ${b.command}: ${b.command === 'create' ? text.slice(0, 50) : b.slug}`,
    }))
  })
  app.post('/api/lint-fix', c => c.json(jobs.start({ kind: 'write', origin: 'lint', label: 'Fix lint findings', prompt: '/lint fix' })))
  app.post('/api/ask', async c => {
    const b = await c.req.json<{ question: string; sessionId?: string }>()
    if (!b.question.trim()) throw new UserError('Write a question first.')
    if (b.sessionId && !jobs.list.some(j => j.origin === 'ask' && j.sessionId === b.sessionId)) throw new UserError('That conversation has ended. Start a new one.')
    return c.json(jobs.start({ kind: 'read', origin: 'ask', label: b.question, prompt: `/query ${b.question}`, sessionId: b.sessionId }))
  })
  app.post('/api/undo', async c => {
    const { sha } = await c.req.json<{ sha: string }>()
    await jobs.exclusive(() => git.undo(root, sha))
    return c.json({ ok: true })
  })

  app.post('/api/jobs/:id/stop', c => { jobs.stop(c.req.param('id')); return c.json({ ok: true }) })
  app.post('/api/jobs/:id/answer', async c => {
    const b = await c.req.json<{ pending: string; value: boolean | Record<string, string> }>()
    jobs.answer(c.req.param('id'), b.pending, b.value)
    return c.json({ ok: true })
  })
  app.post('/api/jobs/:id/reply', async c => {
    const { text } = await c.req.json<{ text: string }>()
    if (!text.trim()) throw new UserError('Write a reply first.')
    return c.json(jobs.reply(c.req.param('id'), text))
  })

  app.get('/api/events', c => streamSSE(c, async stream => {
    // Text arrives many times a second; send each changed run at most ten times a second.
    const changed = new Set(jobs.list)
    const off = jobs.subscribe(j => changed.add(j))
    stream.onAbort(off)
    let quiet = 0
    while (!stream.aborted) {
      const batch = [...changed].reverse()
      changed.clear()
      for (const j of batch) await stream.writeSSE({ data: JSON.stringify(j) })
      quiet = batch.length ? 0 : quiet + 1
      if (quiet % 150 === 149) await stream.write(': still here\n\n')
      await stream.sleep(100)
    }
    off()
  }))
  app.all('/api/*', c => c.json({ error: 'Not found' }, 404))

  app.get('*', c => {
    const name = c.req.path === '/' ? 'index.html' : c.req.path.slice(1)
    const file = path.resolve(o.dist, name)
    if (!file.startsWith(o.dist + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return c.text('Not found', 404)
    const type = STATIC[path.extname(file)] ?? 'application/octet-stream'
    if (name === 'index.html') return c.html(fs.readFileSync(file, 'utf8').replace('__SIFT_TOKEN__', o.token))
    return c.body(fs.readFileSync(file), 200, { 'Content-Type': type })
  })
  return app
}

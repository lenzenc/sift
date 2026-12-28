import { expect, test, vi } from 'vitest'
import { createApp } from '../server/app.ts'
import type { runClaude } from '../server/claude.ts'
import { Jobs } from '../server/jobs.ts'
import type { Job } from '../shared.ts'
import { commit, get, put, sift } from './helpers.ts'

type Runner = typeof runClaude
function setup(runner: Runner = async () => ({ ok: true, text: 'done', cost: 0 })) {
  const root = sift()
  const jobs = new Jobs(root, runner)
  const app = createApp({ root, dist: '/nonexistent', port: 4317, token: 'secret', jobs })
  const call = (url: string, init: RequestInit = {}, headers: Record<string, string> = {}) =>
    app.request(url, { ...init, headers: { host: '127.0.0.1:4317', 'x-sift-token': 'secret', ...headers } })
  const post = (url: string, body: unknown) => call(url, { method: 'POST', body: JSON.stringify(body) })
  return { root, jobs, call, post }
}
const ended = (j: Job) => vi.waitFor(() => { if (['queued', 'running', 'waiting'].includes(j.status)) throw new Error(j.status) }, 5000)

test('rejects other hosts, other sites and missing tokens', async () => {
  const { call } = setup()
  expect((await call('/api/state')).status).toBe(200)
  expect((await call('/api/state', {}, { host: 'evil.example:4317' })).status).toBe(403)
  expect((await call('/api/state', {}, { origin: 'https://evil.example' })).status).toBe(403)
  expect((await call('/api/state', {}, { 'x-sift-token': '' })).status).toBe(401)
  expect((await call('/api/state?t=secret', {}, { 'x-sift-token': 'wrong!' })).status).toBe(401)
})

test('serves a saved web page as text only', async () => {
  const { root, call } = setup()
  put(root, 'raw/assets/p.html', '<script>alert(1)</script>')
  put(root, 'raw/assets/p.svg', '<svg onload="x()"/>')
  for (const f of ['p.html', 'p.svg']) {
    const r = await call(`/api/asset?path=raw/assets/${f}`)
    expect(r.headers.get('content-type')).toContain('text/plain')
    expect(r.headers.get('content-security-policy')).toContain("default-src 'none'")
  }
  expect((await call('/api/asset?path=raw/assets/../../CLAUDE.md')).status).toBe(400)
})

test('captures over HTTP without touching line endings', async () => {
  const { root, call } = setup()
  const form = new FormData()
  form.append('note', new Blob([JSON.stringify({ text: 'one\ntwo\r\nthree', process: true })], { type: 'application/json' }))
  const r = await (await call('/api/capture', { method: 'POST', body: form })).json()
  expect(get(root, r.path).endsWith('\n\none\ntwo\r\nthree\n')).toBe(true)
  expect(r.job).toBeTruthy()
})

test('writing runs wait for each other and reading runs do not', async () => {
  const active: string[] = []
  let most = 0
  const release: (() => void)[] = []
  const { jobs } = setup(async (_r, kind, prompt) => {
    active.push(prompt)
    if (kind === 'write') most = Math.max(most, active.filter(p => p.startsWith('w')).length)
    await new Promise<void>(r => release.push(r))
    active.splice(active.indexOf(prompt), 1)
    return { ok: true, text: '', cost: 0 }
  })
  const mk = (kind: 'write' | 'read', prompt: string) => jobs.start({ kind, origin: 'process', label: prompt, prompt })
  const [a, b, c] = [mk('write', 'w1'), mk('write', 'w2'), mk('read', 'r')]
  await vi.waitFor(() => expect(active.sort()).toEqual(['r', 'w1']))
  expect(b.status).toBe('queued')
  release.splice(0).forEach(f => f())
  await vi.waitFor(() => expect(active).toEqual(['w2']))
  release.splice(0).forEach(f => f())
  await Promise.all([a, b, c].map(ended))
  expect(most).toBe(1)
})

test('will not start a writing run over unrelated changes', async () => {
  const runner = vi.fn<Runner>(async () => ({ ok: true, text: '', cost: 0 }))
  const { root, jobs } = setup(runner)
  put(root, 'raw/hand.md', 'fine')
  put(root, 'wiki/half.md', 'not fine')
  const j = jobs.start({ kind: 'write', origin: 'process', label: '', prompt: '/process' })
  await ended(j)
  expect(j).toMatchObject({ status: 'failed', error: expect.stringContaining('wiki/half.md') })
  expect(runner).not.toHaveBeenCalled()
  commit(root, 'tidy')
  const k = jobs.start({ kind: 'write', origin: 'process', label: '', prompt: '/process' })
  await ended(k)
  expect(k.status).toBe('done')
})

test('approvals are shown one at a time and answered by id', async () => {
  const got: unknown[] = []
  const { jobs, post } = setup(async (_r, _k, _p, _s, abort, h) => {
    const ask = (detail: string) => h.ask({ type: 'approval', tool: 'Bash', detail }, abort.signal)
    got.push(...await Promise.all([ask('one'), ask('two')]))
    return { ok: true, text: '', cost: 0 }
  })
  const j = jobs.start({ kind: 'write', origin: 'process', label: '', prompt: 'x' })
  await vi.waitFor(() => expect(j.pending?.detail).toBe('one'))
  expect((await post(`/api/jobs/${j.id}/answer`, { pending: 'stale', value: true })).status).toBe(400)
  await post(`/api/jobs/${j.id}/answer`, { pending: j.pending!.id, value: true })
  await vi.waitFor(() => expect(j.pending?.detail).toBe('two'))
  await post(`/api/jobs/${j.id}/answer`, { pending: j.pending!.id, value: false })
  await ended(j)
  expect(got).toEqual([true, false])
})

test('stopping settles an open question, reports leftovers and allows a reply', async () => {
  const prompts: string[] = []
  const { root, jobs } = setup(async (r, _k, p, _s, abort, h) => {
    prompts.push(p)
    h.onSession('s1')
    if (prompts.length > 1) return { ok: true, text: '', cost: 0 }
    put(r, 'wiki/half.md', 'x')
    await h.ask({ type: 'approval', tool: 'Bash', detail: '' }, abort.signal)
    throw new Error('aborted')
  })
  const j = jobs.start({ kind: 'write', origin: 'process', label: '', prompt: 'x' })
  await vi.waitFor(() => expect(j.status).toBe('waiting'))
  jobs.stop(j.id)
  await ended(j)
  await vi.waitFor(() => expect(j).toMatchObject({ status: 'stopped', leftover: ['wiki/half.md'], pending: undefined }))
  const k = jobs.reply(j.id, '/reset all')
  await ended(k)
  expect(k.status).toBe('done')
  expect(prompts[1]).toBe('My reply: /reset all')
  expect(get(root, 'wiki/half.md')).toBe('x')
})

test('a decision is sent as typed, with the project named separately', async () => {
  const runner = vi.fn<Runner>(async () => ({ ok: true, text: '', cost: 0 }))
  const { root, post } = setup(runner)
  put(root, 'projects/p/README.md', '# P\n'); commit(root, 'p')
  await post('/api/project', { command: 'decision', slug: 'p', text: 'Drip lines.' })
  await vi.waitFor(() => expect(runner).toHaveBeenCalled())
  expect(runner.mock.calls[0][2]).toBe('/project decision Drip lines.')
  expect(runner.mock.calls[0][6]).toContain('"p"')
  expect((await post('/api/project', { command: 'reset', slug: 'p' })).status).toBe(400)
  expect((await post('/api/process', { files: ['raw/../CLAUDE.md'] })).status).toBe(400)
})

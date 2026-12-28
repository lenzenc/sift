import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from 'vitest'
import { capture, slugOf, titleFrom, today } from '../server/capture.ts'
import { get, put, sh, sift } from './helpers.ts'

test('keeps the text byte for byte', async () => {
  const root = sift()
  const text = '  teh kettle  \r\n\r\n\tnaïve “quotes” 🌱   \r\nlast line  '
  const r = await capture(root, { text, title: 'Kettle test' })
  expect(r.warning).toBeUndefined()
  expect(get(root, r.path)).toBe(`# Kettle test\nCaptured: ${today()}\n\n${text}\n`)
  expect(sh(root, 'git', 'log', '-1', '--format=%s').trim()).toBe(`sift: capture ${path.basename(r.path)}`)
  expect(sh(root, 'git', 'status', '--porcelain')).toBe('')
})

test('never reuses a name in the inbox or the archive', async () => {
  const root = sift()
  put(root, `archive/${today()}-same-thing.md`, 'x')
  expect((await capture(root, { text: 'Same thing' })).path).toBe(`raw/${today()}-same-thing-2.md`)
  expect((await capture(root, { text: 'Same thing' })).path).toBe(`raw/${today()}-same-thing-3.md`)
})

test('copies files unchanged and links them so the link survives archiving', async () => {
  const root = sift()
  const data = new Uint8Array([0, 255, 13, 10, 7])
  const r = await capture(root, { text: 'first days', files: [{ name: '../Brew Log.PNG', data }, { name: 'Brew Log.png', data }] })
  expect([...fs.readFileSync(path.join(root, 'raw/assets/brew-log.png'))]).toEqual([...data])
  const note = get(root, r.path)
  expect(note).toContain('Source: Brew Log.PNG, Brew Log.png\n\n[brew-log.png](../raw/assets/brew-log.png)\n[brew-log-2.png](../raw/assets/brew-log-2.png)\n\nfirst days\n')
})

test('writes header lines only when they apply', async () => {
  const root = sift()
  put(root, 'projects/pod/README.md', '# Pod\n')
  const r = await capture(root, { text: 'https://example.com/a?b=1 why', link: true, project: 'pod', date: '2020-01-02' })
  expect(get(root, r.path)).toBe(`# example.com/a\nCaptured: ${today()}\nDate: 2020-01-02\nSource: https://example.com/a?b=1\nProject: pod\n\nhttps://example.com/a?b=1 why\n`)
  await expect(capture(root, { text: 'x', project: 'nope' })).rejects.toThrow('no project')
  await expect(capture(root, { text: 'no address', link: true })).rejects.toThrow('http')
  await expect(capture(root, { text: ' \n ' })).rejects.toThrow('Nothing')
})

test('commits only its own files', async () => {
  const root = sift()
  put(root, 'wiki/index.md', 'edited')
  put(root, 'raw/by-hand.md', 'mine')
  sh(root, 'git', 'add', 'wiki/index.md')
  await capture(root, { text: 'A new thought' })
  expect(sh(root, 'git', 'show', '--name-only', '--format=').trim()).toBe(`raw/${today()}-new-thought.md`)
})

test('keeps the note and says so when the commit is refused', async () => {
  const root = sift()
  put(root, 'archive/a.md', 'original')
  sh(root, 'git', 'add', '-A'); sh(root, 'git', 'commit', '-qm', 'x')
  put(root, 'archive/a.md', 'changed')
  const r = await capture(root, { text: 'Still saved' })
  expect(r.warning).toContain('archive/a.md')
  expect(get(root, r.path)).toContain('Still saved')
})

test('names', () => {
  expect(slugOf('ADR for the parser')).toBe('about-adr-parser')
  expect(slugOf('Grinder')).toBe('grinder-note')
  expect(slugOf('Café “Zürich” — naïve')).toBe('cafe-zurich-naive')
  expect(slugOf('日本語')).toBe('note')
  expect(titleFrom({ text: '\n## Hello *you*\nmore' })).toBe('Hello *you*')
  expect(titleFrom({ text: 'Talked to Marco at the roastery. He says light roasts want hotter water, 96C.' })).toBe('Talked to Marco at the roastery')
  expect(titleFrom({ text: '', files: [{ name: 'kick_off-call.txt', data: new Uint8Array() }] })).toBe('kick off call')
})

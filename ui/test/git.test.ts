import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from 'vitest'
import { changes, history, lint, undo, undoCheck } from '../server/git.ts'
import { commit, get, put, sh, sift } from './helpers.ts'

function processed(message = 'sift: process 1 note(s)') {
  const root = sift()
  put(root, 'raw/n.md', 'original')
  commit(root, 'sift: capture n.md')
  sh(root, 'git', 'mv', 'raw/n.md', 'archive/n.md')
  put(root, 'wiki/n.md', '# N\n')
  return { root, sha: commit(root, message) }
}

test('undoes a pass and puts the note back unchanged', async () => {
  const { root, sha } = processed()
  expect((await undoCheck(root)).ok).toBe(true)
  await undo(root, sha)
  expect(get(root, 'raw/n.md')).toBe('original')
  expect(fs.existsSync(path.join(root, 'archive/n.md'))).toBe(false)
  expect((await history(root))[0].subject).toBe('sift: undo "process 1 note(s)"')
  expect((await undoCheck(root)).ok).toBe(false)
})

test('refuses when a note exists only in the archive', async () => {
  const root = sift()
  put(root, 'archive/by-hand.md', 'never in raw')
  const sha = commit(root, 'sift: process 1 note(s)')
  expect((await undoCheck(root)).reason).toContain('archive/by-hand.md')
  await expect(undo(root, sha)).rejects.toThrow('lose')
  expect(get(root, 'archive/by-hand.md')).toBe('never in raw')
})

test('refuses other commits, stale requests and a dirty tree', async () => {
  const { root } = processed('sift: project create n')
  expect((await undoCheck(root)).ok).toBe(false)
  const b = processed()
  await expect(undo(b.root, '0'.repeat(40))).rejects.toThrow('newer')
  put(b.root, 'wiki/n.md', 'edited')
  expect((await undoCheck(b.root)).reason).toContain('uncommitted')
})

test('lists awkward names and runs lint', async () => {
  const root = sift()
  put(root, 'wiki/ü b.md', '# U\n')
  expect(await changes(root)).toEqual(['wiki/ü b.md'])
  expect(await lint(root)).toMatchObject({ clean: false })
})

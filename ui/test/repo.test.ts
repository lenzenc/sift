import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from 'vitest'
import { isPageWrite } from '../server/claude.ts'
import { kindOf, linksIn, readPage, readState, safePath, search, section } from '../server/repo.ts'
import { put, sift } from './helpers.ts'

test('links resolve from the page and skip code and outside addresses', () => {
  const text = '[a](./b.md) [c](../../archive/x.md#top) `[no](./no.md)` [w](https://x.y) [s](my%20note.md)\n```\n[no](./no2.md)\n```\n'
  expect(linksIn(text, 'projects/p/README.md')).toEqual(['projects/p/b.md', 'archive/x.md', 'projects/p/my note.md'])
})

test('refuses paths outside the four folders', () => {
  const root = sift()
  put(root, 'wiki/a.md', '# A')
  fs.symlinkSync('/etc', path.join(root, 'wiki/out'))
  expect(safePath(root, 'wiki/a.md')).toBe(path.join(root, 'wiki/a.md'))
  for (const p of ['../x', 'wiki/../CLAUDE.md', '/etc/passwd', '.git/config', 'wiki/.hidden', 'CLAUDE.md', 'wiki/out/hosts', 'wiki', '', 'wiki/missing.md'])
    expect(() => safePath(root, p), p).toThrow()
})

test('reads projects, questions and the topic map', () => {
  const root = sift()
  put(root, 'wiki/a.md', '# Alpha\n\nSee [B](./b.md).\n\n## Open Questions\n- Why? (2026-01-01)\n\n## Sources\n- [n](../archive/n.md)\n')
  put(root, 'wiki/b.md', '# Beta\n')
  put(root, 'wiki/index.md', '- [Alpha](./a.md) — First letter.\n')
  put(root, 'projects/p/README.md', '# Pod\n\n**Status:** Active\n\nMake it.\n\n## Pages\n- [Actions](./actions.md)\n')
  put(root, 'projects/p/actions.md', '# Actions\n[Pod](./README.md) [A](../../wiki/a.md)\n- [ ] one\n- [x] two\n')
  put(root, 'archive/n.md', '# N\nCaptured: 2026-01-01\nProject: p\n\nhi\n')
  const s = readState(root, [])
  expect(s.topics[0]).toEqual({ path: 'wiki/a.md', title: 'Alpha', about: 'First letter.', sources: 1 })
  expect(s.projects[0]).toMatchObject({ slug: 'p', active: true, purpose: 'Make it.', openActions: 1 })
  expect(s.questions).toEqual([{ text: 'Why? (2026-01-01)', path: 'wiki/a.md', title: 'Alpha' }])
  expect(s.archive[0]).toMatchObject({ project: 'p', usedBy: [{ path: 'wiki/a.md', title: 'Alpha' }] })
  expect(s.graph.edges).toEqual([['wiki/a.md', 'wiki/b.md'], ['projects/p/README.md', 'wiki/a.md']])
  expect(readPage(root, 'archive/n.md').usedBy).toHaveLength(1)
  expect(search(root, 'ALPHA first').map(h => h.path)).toEqual(['wiki/index.md'])
  expect(section('## Sources\n- a\n\ntext\n- b\n## Next\n- c', 'Sources')).toEqual(['a', 'b'])
})

test('kinds', () => {
  expect(kindOf({}, 'https://a.b/c')).toBe('link')
  expect(kindOf({}, 'Sam: hi\nLee: yes\nSam: ok')).toBe('transcript')
  expect(kindOf({}, 'just words')).toBe('note')
})

test('only pages in wiki/ and projects/ are written without asking', () => {
  const root = sift()
  fs.symlinkSync(path.join(root, 'archive'), path.join(root, 'wiki/arch'))
  const w = (file_path: string) => isPageWrite(root, 'Write', { file_path })
  expect(w(path.join(root, 'wiki/a.md'))).toBe(true)
  put(root, 'raw/old.md', 'x')
  expect(w(path.join(root, 'raw/new.md'))).toBe(true)
  expect(w(path.join(root, 'projects/new/adr/x.md'))).toBe(true)
  for (const p of ['archive/a.md', 'raw/old.md', 'raw/assets/a.md', 'CLAUDE.md', '.claude/rules/wiki.md', 'wiki/../archive/a.md', 'wiki/arch/a.md', 'wiki/a.sh'])
    expect(w(path.join(root, p)), p).toBe(false)
  expect(isPageWrite(root, 'Bash', { command: 'x' })).toBe(false)
})

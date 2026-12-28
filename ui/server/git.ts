// Git access. Commits made here obey the same invariants as Claude's commits.
import { execFile } from 'node:child_process'
import path from 'node:path'
import type { Commit, UndoCheck } from '../shared.ts'
import { UserError } from './repo.ts'

export function run(cmd: string, args: string[], cwd: string, env = {}): Promise<{ code: number; out: string; err: string }> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, ...env } }, (e, out, err) => {
      if (e && typeof e.code !== 'number') reject(e)
      else resolve({ code: e ? Number(e.code) : 0, out, err })
    })
  })
}

export async function git(root: string, ...args: string[]): Promise<string> {
  const r = await run('git', args, root)
  if (r.code) throw new Error(`git ${args[0]} failed: ${(r.err || r.out).trim()}`)
  return r.out
}

/** Uncommitted paths. A rename lists both of its names. */
export async function changes(root: string): Promise<string[]> {
  const out = (await git(root, 'status', '--porcelain', '-z', '--no-renames', '--untracked-files=all')).split('\0').filter(Boolean)
  return out.map(l => l.slice(3))
}
export const outsideRaw = (paths: string[]) => paths.filter(p => !p.startsWith('raw/'))

export async function checkInvariants(root: string) {
  const r = await run(path.join(root, '.claude/hooks/check-invariants.sh'), ['--now'], root, { CLAUDE_PROJECT_DIR: root })
  if (r.code) throw new UserError(r.err.trim() || 'The archive check failed')
}

/** Commit exactly these files, whatever else is staged. */
export async function commitFiles(root: string, files: string[], message: string) {
  await checkInvariants(root)
  await git(root, 'add', '--', ...files)
  await git(root, 'commit', '-q', '-m', message, '--', ...files)
}

export async function history(root: string): Promise<Commit[]> {
  const out = await git(root, 'log', '-100', '--format=%H%x1f%cs%x1f%s', '--grep=^sift:')
  return out.split('\n').filter(Boolean).map(l => { const [sha, date, subject] = l.split('\x1f'); return { sha, date, subject } })
}

export async function showCommit(root: string, sha: string): Promise<string> {
  if (!/^[0-9a-f]{7,40}$/.test(sha)) throw new UserError('Not a commit')
  return git(root, 'show', '--no-color', '--no-ext-diff', '-M', '--stat', '--patch', '--format=%s%n%n%b', sha)
}

/**
 * The latest commit can be undone only when that loses no original. Reverting
 * takes notes out of archive/, so each one must go back to raw/ byte for byte.
 */
export async function undoCheck(root: string): Promise<UndoCheck> {
  const [sha, parents, subject] = (await git(root, 'log', '-1', '--format=%H%x1f%P%x1f%s')).trim().split('\x1f')
  const no = (reason: string): UndoCheck => ({ ok: false, reason, sha, subject })
  if (!/^sift: (process |lint fixes)/.test(subject)) return no('Only a process or lint-fix pass that is the latest commit can be undone here.')
  if (parents.split(' ').length !== 1) return no('The latest commit is a merge.')
  if ((await changes(root)).length) return no('There are uncommitted changes.')
  const raw = (await git(root, 'diff-tree', '-r', '--no-renames', '-z', parents, sha)).split('\0').filter(Boolean)
  const added: [string, string][] = []
  const returned = new Set<string>()
  for (let i = 0; i + 1 < raw.length; i += 2) {
    const [, , before, after, status] = raw[i].split(' ')
    const file = raw[i + 1]
    if (file.startsWith('raw/') && status === 'D') returned.add(before)
    else if (file.startsWith('archive/') && status === 'A') added.push([file, after])
    else if (file.startsWith('archive/') || file.startsWith('raw/')) return no(`This pass also changed ${file}, which must not be altered.`)
  }
  const lost = added.find(([, blob]) => !returned.has(blob))
  if (lost) return no(`Undoing would lose ${lost[0]}: it was never committed in raw/.`)
  return { ok: true, reason: '', sha, subject }
}

export async function undo(root: string, sha: string) {
  const check = await undoCheck(root)
  if (!check.ok) throw new UserError(check.reason)
  if (check.sha !== sha) throw new UserError('A newer commit exists. Look at the history again.')
  try {
    await git(root, 'revert', '--no-commit', sha)
    await git(root, 'commit', '-q', '-m', `sift: undo "${check.subject.replace(/^sift: /, '')}"`)
  } catch (e) {
    await run('git', ['revert', '--abort'], root)
    throw e
  }
}

export async function lint(root: string): Promise<{ clean: boolean; report: string }> {
  const r = await run('python3', ['.claude/skills/lint/scripts/lint.py', '--root', root], root)
  if (r.code > 1) throw new Error(r.err)
  return { clean: r.code === 0, report: r.out }
}

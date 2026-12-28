import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const repo = path.resolve(import.meta.dirname, '../..')
export const sh = (root: string, cmd: string, ...args: string[]) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8' })
export const put = (root: string, file: string, text: string) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
  fs.writeFileSync(path.join(root, file), text)
}
export const get = (root: string, file: string) => fs.readFileSync(path.join(root, file), 'utf8')

/** An empty Sift repository with the real hooks and scripts. */
export function sift(): string {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'sift-ui-')))
  fs.cpSync(path.join(repo, '.claude'), path.join(root, '.claude'), { recursive: true })
  fs.copyFileSync(path.join(repo, '.gitignore'), path.join(root, '.gitignore'))
  for (const d of ['raw', 'raw/assets', 'projects', 'archive']) put(root, `${d}/.gitkeep`, '')
  put(root, 'wiki/index.md', '# Wiki Index\n\n<!-- TOPICS_START -->\n<!-- TOPICS_END -->\n')
  sh(root, 'git', 'init', '-q')
  sh(root, 'git', 'config', 'user.name', 'Test')
  sh(root, 'git', 'config', 'user.email', 'test@example.invalid')
  sh(root, 'git', 'config', 'commit.gpgsign', 'false')
  commit(root, 'start')
  return root
}
export function commit(root: string, message: string) {
  sh(root, 'git', 'add', '-A')
  sh(root, 'git', 'commit', '-qm', message)
  return sh(root, 'git', 'rev-parse', 'HEAD').trim()
}

import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { Jobs } from './jobs.ts'

const here = import.meta.dirname
const root = fs.realpathSync(process.env.SIFT_ROOT ?? path.join(here, '../..'))
const dist = path.join(here, '../dist')
const port = Number(process.env.PORT ?? 4317)

if (!fs.existsSync(path.join(root, 'wiki')) || !fs.existsSync(path.join(root, '.claude/skills/process'))) {
  console.error(`${root} does not look like a Sift repository.`)
  process.exit(1)
}
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('The app has not been built yet. Run: npm run build')
  process.exit(1)
}

const app = createApp({ root, dist, port, token: randomBytes(24).toString('hex'), jobs: new Jobs(root) })
const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port }, () => {
  const url = `http://127.0.0.1:${port}`
  console.log(`Sift is at ${url}\nNotes: ${root}\nStop with Ctrl+C.`)
  if (process.argv.includes('--open') && process.platform === 'darwin') spawn('open', [url], { stdio: 'ignore' })
})
server.on('error', (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Is Sift already running? Set PORT to use another.` : e.message)
  process.exit(1)
})

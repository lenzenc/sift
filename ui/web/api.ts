import type { Job } from '../shared.ts'

const token = document.querySelector<HTMLMetaElement>('meta[name=sift-token]')!.content

async function send<T>(url: string, init: RequestInit = {}): Promise<T> {
  let r: Response
  try { r = await fetch(url, { ...init, headers: { ...init.headers, 'x-sift-token': token } }) }
  catch { throw new Error('The Sift server is not running. Start it again with npm start in ui/.') }
  const body = await r.json()
  if (!r.ok) throw new Error(body.error ?? r.statusText)
  return body
}
export const load = <T,>(url: string) => send<T>(url)
export const post = <T = unknown,>(url: string, body: unknown = {}) =>
  send<T>(url, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } })
export const postForm = <T,>(url: string, form: FormData) => send<T>(url, { method: 'POST', body: form })
export const assetUrl = (path: string) => `/api/asset?path=${encodeURIComponent(path)}&t=${token}`

/** Follow job updates, reconnecting when the server comes back. */
export function followJobs(onJob: (j: Job) => void, onLink: (up: boolean) => void): () => void {
  const stop = new AbortController()
  void (async () => {
    while (!stop.signal.aborted) {
      try {
        const r = await fetch('/api/events', { headers: { 'x-sift-token': token }, signal: stop.signal })
        // The token changes when the server restarts, so an old page has to be loaded again.
        if (r.status === 401) return location.reload()
        const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader()
        onLink(true)
        let rest = ''
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          const events = (rest + value).split('\n\n')
          rest = events.pop()!
          for (const e of events) if (e.startsWith('data: ')) onJob(JSON.parse(e.slice(6)))
        }
      } catch { /* reconnect below */ }
      if (stop.signal.aborted) return
      onLink(false)
      await new Promise(r => setTimeout(r, 1500))
    }
  })()
  return () => stop.abort()
}

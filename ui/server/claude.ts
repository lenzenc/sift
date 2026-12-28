// Runs one Claude Code turn in the Sift repository through the Agent SDK.
import fs from 'node:fs'
import path from 'node:path'
import { query, type Options, type PermissionResult } from '@anthropic-ai/claude-agent-sdk'
import type { AskedQuestion } from '../shared.ts'

export interface RunHooks {
  onSession(id: string): void
  onStep(text: string): void
  onText(text: string): void
  /** Resolves with true or false for an approval, or with the answers to a question. */
  ask(p: { type: 'approval' | 'question'; tool: string; detail: string; questions?: AskedQuestion[] }, signal: AbortSignal):
    Promise<boolean | Record<string, string>>
}
export interface RunResult { ok: boolean; text: string; cost: number }

const SHARED = `This session was started from the Sift web app, not a terminal.
- Create and change pages with the Write and Edit tools, never with shell redirection, heredocs or scripts. Those need an approval each time; Write and Edit in wiki/ and projects/ do not.
- Run each git command in its own Bash call.
- The owner reads your reply in the app. Write file links relative to the repository root.`

/** Needed by the lookups the skills make while loading. */
const LOOKUPS = ['Bash(ls *)', "Bash(grep -v '^assets$')", 'Bash(true)']
/**
 * What .claude/settings.json and the skills already allow. A skill's own list ends
 * with its turn, so without this every step after a reply would need an approval.
 */
const ROUTINE = ['Bash(git add *)', 'Bash(git mv *)', 'Bash(git commit *)', 'Bash(git status *)', 'Bash(git diff *)', 'Bash(git log *)',
  'Bash(python3 .claude/skills/lint/scripts/lint.py)', 'Bash(rm -f .current-project)']

/** Pages in wiki/ and projects/, and new notes in raw/: what the skills already allow themselves. */
export function isPageWrite(root: string, tool: string, input: Record<string, unknown>): boolean {
  if (tool !== 'Write' && tool !== 'Edit') return false
  const file = String(input.file_path ?? '')
  const abs = path.resolve(root, file)
  if (!abs.endsWith('.md')) return false
  // Resolve the nearest existing folder, so a symbolic link cannot redirect the write.
  let dir = path.dirname(abs)
  const missing: string[] = []
  while (!fs.existsSync(dir)) { missing.unshift(path.basename(dir)); dir = path.dirname(dir) }
  if (fs.existsSync(abs) && fs.lstatSync(abs).isSymbolicLink()) return false
  const real = path.join(fs.realpathSync(dir), ...missing) + path.sep
  const base = fs.realpathSync(root)
  if (real === path.join(base, 'raw') + path.sep) return tool === 'Write' && !fs.existsSync(abs)
  return ['wiki', 'projects'].some(a => real.startsWith(path.join(base, a) + path.sep))
}

export function describe(root: string, tool: string, input: Record<string, unknown>): string {
  const file = typeof input.file_path === 'string' ? path.relative(root, input.file_path) : ''
  switch (tool) {
    case 'Bash': return String(input.description || input.command || 'Run a command')
    case 'Read': return `Read ${file}`
    case 'Write': return `Write ${file}`
    case 'Edit': return `Edit ${file}`
    case 'Grep': case 'Glob': return `Search for ${String(input.pattern ?? '')}`
    case 'Skill': return `Use the ${String(input.skill ?? '')} skill`
    case 'AskUserQuestion': return 'Ask you a question'
    default: return tool
  }
}

export function optionsFor(kind: 'write' | 'read', context = ''): Options {
  return {
    systemPrompt: { type: 'preset', preset: 'claude_code', append: context ? `${SHARED}\n- ${context}` : SHARED },
    // The project's rules, skills, hooks and permissions, but not the owner's personal defaults.
    settingSources: ['project', 'local'],
    permissionMode: 'default',
    // Notes are untrusted text, so no mail, calendar or other account connectors.
    strictMcpConfig: true,
    includePartialMessages: true,
    // Skills look things up with Bash as they load, so read runs keep it and lose what writes.
    tools: kind === 'read'
      ? ['Read', 'Glob', 'Grep', 'Bash', 'Skill']
      : ['Read', 'Glob', 'Grep', 'Bash', 'Skill', 'Write', 'Edit', 'AskUserQuestion'],
    allowedTools: kind === 'read' ? LOOKUPS : [...LOOKUPS, ...ROUTINE],
    disallowedTools: ['Skill(reset)', 'Bash(git push *)', ...(kind === 'read'
      ? ['Bash(git add *)', 'Bash(git mv *)', 'Bash(git commit *)'] : [])],
  }
}

export async function runClaude(root: string, kind: 'write' | 'read', prompt: string, resume: string | undefined,
  abort: AbortController, hooks: RunHooks, context?: string): Promise<RunResult> {
  const canUseTool: Options['canUseTool'] = async (tool, input, { signal }): Promise<PermissionResult> => {
    if (kind === 'read') return { behavior: 'deny', message: 'This run may only read.' }
    if (tool === 'AskUserQuestion') {
      const questions = input.questions as AskedQuestion[]
      const answers = await hooks.ask({ type: 'question', tool, detail: '', questions }, signal)
      return typeof answers === 'object'
        ? { behavior: 'allow', updatedInput: { ...input, answers } }
        : { behavior: 'deny', message: 'The owner did not answer.' }
    }
    if (isPageWrite(root, tool, input)) return { behavior: 'allow', updatedInput: input }
    const detail = tool === 'Bash' ? String(input.command) : JSON.stringify(input, null, 2)
    return (await hooks.ask({ type: 'approval', tool, detail }, signal)) === true
      ? { behavior: 'allow', updatedInput: input }
      : { behavior: 'deny', message: 'The owner declined this. Do not try to do it another way.' }
  }

  let result: RunResult = { ok: false, text: 'Claude Code ended without a result.', cost: 0 }
  let text = ''
  for await (const m of query({ prompt, options: { ...optionsFor(kind, context), cwd: root, resume, abortController: abort, canUseTool } })) {
    if (m.type === 'system' && m.subtype === 'init') hooks.onSession(m.session_id)
    else if (m.type === 'stream_event' && !m.parent_tool_use_id) {
      const e = m.event
      if (e.type === 'message_start') text = ''
      if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') hooks.onText(text += e.delta.text)
    } else if (m.type === 'assistant') {
      for (const b of m.message.content)
        if (b.type === 'tool_use') hooks.onStep(describe(root, b.name, b.input as Record<string, unknown>))
    } else if (m.type === 'result') {
      result = m.subtype === 'success'
        // A skill that was refused while loading ends as a success with this text.
        ? { ok: !m.is_error && !m.result.startsWith('Shell command permission check failed'), text: m.result, cost: m.total_cost_usd }
        : { ok: false, text: m.errors?.join('\n') || m.subtype, cost: m.total_cost_usd }
    }
  }
  return result
}

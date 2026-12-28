# Sift web app

A local web app over this repository. It shows the files, and runs Claude Code when something needs judgment.

```console
$ make ui          # from the repository root: installs if needed, builds, then opens http://127.0.0.1:4317
```

Or, in this folder, `npm install` once and then `npm start`.

Needs Node 23.6 or later. `PORT` changes the port. `SIFT_ROOT` points the app at another Sift folder.

## What runs Claude, and what does not

| Done directly by the app | Done by Claude Code |
| --- | --- |
| Capturing notes, transcripts, files, and links | Processing (`/process`) |
| Reading, search, topic map, history, health check | Asking (`/query`) |
| Selecting a project | Creating and completing projects, decisions, status (`/project`) |
| Undoing the latest pass | Saving a whole web page (`/capture --full`), fixing lint findings (`/lint fix`) |

`/reset` is left out on purpose. Run it in a terminal.

## Signing in and cost

The app has no sign-in of its own. The Claude Agent SDK uses the credentials it finds: `ANTHROPIC_API_KEY` if it is set, otherwise the Claude Code login on this Mac. Anthropic's documentation tells people who build on the Agent SDK to use an API key, and does not say clearly whether a personal tool like this one may use a Claude subscription. An API key is the unambiguous choice, and is billed per use.

The amount shown on a finished run is Claude Code's own estimate at API prices.

## How it behaves

- **One writer at a time.** Runs that change files wait for each other, and so do captures. Capturing during a run is saved when the run ends; the text stays in the box until then.
- **Uncommitted changes pause processing.** A pass commits everything in the folder, so the app will not start one while files outside `raw/` have uncommitted changes. That includes changes to this app.
- **Approvals.** Claude may write pages in `wiki/` and `projects/`, add notes to `raw/`, and run the Git commands the skills use. Anything else shows a card in Activity. Questions and answers can only read.
- **Stopped runs** can leave changes behind. The app lists them and offers to continue. It never discards them.
- **Undo** covers only the latest commit, and only a process or lint-fix pass. It is refused if a note would be lost.
- **Exact text.** Notes are stored as typed. Browsers turn Windows line endings into plain ones in a text box; attach the file if that matters.

## Safety

The server listens on this Mac only, and refuses requests from other websites and from pages without the token made at launch. Runs do not load your personal Claude settings or account connectors. HTML in notes is never run, and saved web pages open as plain text.

## Development

```console
$ npm test
$ npm run typecheck
$ git clone .. /some/scratch/copy && npm run build && SIFT_ROOT=/some/scratch/copy PORT=4391 npm run serve
```

Work against a scratch copy, on a branch, so that test notes stay out of the real archive.

| Path | Purpose |
| --- | --- |
| `server/repo.ts` | Reads pages, links, projects, and search |
| `server/capture.ts` | Writes notes to `raw/` |
| `server/git.ts` | Commits, history, undo, lint |
| `server/claude.ts` | One Claude run: options, permissions, streaming |
| `server/jobs.ts` | Queue, approvals, stop, reply |
| `server/app.ts` | Routes and request checks |
| `web/` | The React app |

import { useState } from 'react'
import { Composer } from '../components/Composer.tsx'
import { Md, NoteRow } from '../components/bits.tsx'
import { TopicMap } from '../components/TopicMap.tsx'
import { pageHref, useApp } from '../context.ts'

export function Home() {
  const { state } = useApp()
  const [skip, setSkip] = useState(0)
  const recent = [...state.inbox, ...state.archive].sort((a, b) => b.captured.localeCompare(a.captured)).slice(0, 8)
  // A different question each day, so none of them is forgotten.
  const day = Math.floor(Date.now() / 86400000)
  const q = state.questions[(day + skip) % (state.questions.length || 1)]
  return (
    <>
      <h1>Workspace</h1>
      <section>
        <div>
          <Composer />
          <h2 className="gap">Recent captures</h2>
          {recent.map(n => <NoteRow key={n.path} note={n} projects={state.projects} />)}
          {!recent.length && <p>Nothing captured yet. Write your first note above.</p>}
        </div>
        <div>
          <div className="card graph"><h2>Topic map</h2><TopicMap graph={state.graph} />
            {state.graph.nodes.length > 0 && <div className="muted">Select a topic to open its page.</div>}</div>
          {q && <div className="card gap"><h2>Open question</h2><Md text={q.text} from={q.path} />
            <div className="flex"><a href={pageHref(q.path)}>{q.title} ↗</a>
              {state.questions.length > 1 && <button className="ghost end" onClick={() => setSkip(skip + 1)}>Another of {state.questions.length}</button>}</div></div>}
        </div>
      </section>
    </>
  )
}

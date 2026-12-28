import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './theme.css'

/** Shows what went wrong instead of an empty page. Runs carry on in the server. */
class Guard extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return <div className="loading"><h2>Something went wrong in the app</h2><p>Your notes are safe, and any run is still going.</p>
      <pre className="bad">{this.state.error.message}</pre><button className="primary" onClick={() => location.reload()}>Reload</button></div>
  }
}

createRoot(document.getElementById('root')!).render(<Guard><App /></Guard>)

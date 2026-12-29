import { Component, type ReactNode } from 'react'

/** If the page itself breaks, say so and offer a way on, instead of leaving it blank. The study is still in the address. */
export class Broken extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <div className="broken" role="alert">
        <h1>Something went wrong</h1>
        <p>Your plot is still saved in the address of this page.</p>
        <div><button className="primary" onClick={() => location.reload()}>Reload this study</button><button onClick={() => { history.replaceState(null, '', location.pathname); location.reload() }}>Start with an empty map</button></div>
      </div>
    )
  }
}

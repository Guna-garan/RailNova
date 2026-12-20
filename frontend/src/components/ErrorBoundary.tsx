import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props { children: ReactNode }
interface State { hasError: boolean }

/**
 * Keeps one broken render from blanking the whole app. The recovery screen is
 * deliberately plain: it has to work when the styled tree does not.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State { return { hasError: true } }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Kept in the console for support; no personal data is sent anywhere.
    console.error('RailNova render error', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div role="alert" className="mx-auto max-w-xl px-4 py-20 sm:px-6">
        <h1 className="font-display text-3xl font-extrabold">Something went wrong on this screen</h1>
        <p className="mt-3 text-muted">
          Your booking and payment records are safe. Reload the page to continue, or go back to the home page.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload the page</button>
          <a href="/" className="btn btn-secondary">Go to the home page</a>
        </div>
      </div>
    )
  }
}

import { Button } from '@lumora/ui'
import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  override componentDidCatch(_error: Error, _errorInfo: ErrorInfo) {
    // Sentry reporting is introduced with the production platform in Slice 15.
  }

  override render() {
    if (!this.state.hasError) return this.props.children

    return (
      <main className="recovery-screen">
        <h1 className="text-h2">Something went wrong</h1>
        <p>Refresh the page to try again. Your learning progress is safe.</p>
        <Button
          onClick={() => {
            window.location.reload()
          }}
        >
          Refresh page
        </Button>
      </main>
    )
  }
}

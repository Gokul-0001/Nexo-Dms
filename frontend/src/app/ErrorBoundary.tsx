import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/shared/ui';

/** Catches render errors so one broken page shows a message instead of a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode; fullPage?: boolean }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Hook for a real error tracker (Sentry etc.) once the backend exists.
    console.error('UI error:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className={this.props.fullPage ? 'grid min-h-screen place-items-center p-6' : 'grid place-items-center py-16'}>
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-danger/15 text-danger">
            <AlertTriangle className="size-7" />
          </div>
          <h2 className="text-xl font-bold">Something went wrong</h2>
          <p className="mt-1.5 text-muted-foreground">
            This page hit an unexpected error. Your data is safe. Try again, or go back to the dashboard.
          </p>
          <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-left text-xs break-words text-muted-foreground">
            {this.state.error.message}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="secondary" onClick={() => this.setState({ error: null })}>
              Try again
            </Button>
            <Button
              onClick={() => {
                window.location.hash = '#/';
                this.setState({ error: null });
              }}
            >
              Go to dashboard
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

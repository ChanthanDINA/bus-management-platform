import { AlertTriangle } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ICON } from '../lib/ui';

interface State { error: Error | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State { return { error }; }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="fatal">
        <div className="card fatal-card">
          <span className="icon-tile danger"><AlertTriangle size={ICON.lg} /></span>
          <h1>Something went wrong</h1>
          <p>The console hit an unexpected error. Reload to continue; if it persists, contact platform support.</p>
          <code>{this.state.error.message}</code>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload console</button>
        </div>
      </div>
    );
  }
}

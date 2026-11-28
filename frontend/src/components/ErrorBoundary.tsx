import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  /** Content to render when no error has occurred. */
  children: ReactNode;
  /** Optional custom fallback UI. Receives the caught error. */
  fallback?: (error: Error) => ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * React error boundary that catches unhandled render errors in its subtree and
 * shows a user-friendly fallback instead of a blank white screen.
 *
 * Usage:
 * ```tsx
 * <ErrorBoundary>
 *   <SomeDeeplyNestedTree />
 * </ErrorBoundary>
 * ```
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // In production a real logger / Sentry call would go here.
    console.error('[ErrorBoundary] Uncaught render error:', error, info.componentStack);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (error !== null) {
      if (this.props.fallback) return this.props.fallback(error);
      return (
        <div
          role="alert"
          className="flex flex-col items-center justify-center min-h-[200px] p-8 text-center rounded-3xl bg-red-50 border border-red-200"
        >
          <span className="material-symbols-outlined text-[40px] text-red-500 mb-3" aria-hidden="true">
            error
          </span>
          <h2 className="text-base font-bold text-red-900 mb-1">Something went wrong</h2>
          <p className="text-sm text-red-700 mb-4">
            An unexpected error occurred in this section. Please reload the page.
          </p>
          <button
            type="button"
            className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 transition-colors"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

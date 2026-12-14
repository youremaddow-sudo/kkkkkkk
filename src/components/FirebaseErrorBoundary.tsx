import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export default class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected Firebase error occurred.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('FirebaseErrorBoundary caught error:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      let parsedSummary = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && typeof parsed.error === 'string') {
          parsedSummary = `${parsed.operationType?.toUpperCase() || 'FIRESTORE'} error on "${parsed.path || 'unknown'}": ${parsed.error}`;
        }
      } catch {
        // use raw message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-surface dark:bg-inverse-surface p-6 text-on-surface dark:text-inverse-on-surface">
          <div className="max-w-lg w-full rounded-xl bg-surface-container-lowest dark:bg-on-background border border-outline-variant dark:border-outline p-6 space-y-4 shadow-sm">
            <div className="flex items-center gap-3 text-error">
              <span className="material-symbols-outlined text-[28px]">error</span>
              <h2 className="font-display text-lg font-bold">Connection or Permission Error</h2>
            </div>
            <p className="text-sm text-on-surface-variant dark:text-inverse-on-surface/80 break-words">
              {parsedSummary}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-primary-container text-on-primary text-sm font-medium hover:bg-primary transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

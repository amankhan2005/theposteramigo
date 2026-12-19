import { Component } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="mx-auto flex max-w-md animate-rise flex-col items-center px-4 py-14 text-center">
      {Icon && <Icon size={24} className="mb-4 text-ink-soft" aria-hidden="true" />}
      <h2 className="text-xl">{title}</h2>
      {children && <p className="mt-2 text-ink-soft">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export const ErrorState = ({ error, onRetry }) => (
  <div role="alert">
    <EmptyState title="That did not load" action={onRetry && <button className="btn-dark" onClick={onRetry}>Try again</button>}>
      {error?.message || 'Something went wrong. Please try again.'}
    </EmptyState>
  </div>
);

export const Spinner = ({ label = 'Loading' }) => (
  <div className="flex justify-center py-20" role="status" aria-label={label}>
    <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-line border-t-ink" />
  </div>
);

/** Last line of defence: show a friendly page instead of a blank screen. */
export class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <EmptyState
        title="This page hit a snag"
        action={<button className="btn-primary" onClick={() => window.location.reload()}>Reload the page</button>}
      >
        Your cart is safe. Reloading usually fixes it.
      </EmptyState>
    );
  }
}

/** Around one part of a page: if it breaks, only that part says so and the rest of the page still works. */
export class PartBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className={`card p-5 text-sm text-ink-soft ${this.props.className || ''}`} role="alert">
        <p className="font-semibold text-ink">This part couldn&apos;t load{this.props.name ? `: ${this.props.name}` : ''}.</p>
        <p className="mt-1">The rest of the page still works. Reload to try again.</p>
      </section>
    );
  }
}

export const BackLink = ({ to, children }) => (
  <Link to={to} className="group inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-ink"><ArrowLeft size={16} className="nudge-back" aria-hidden="true" /> {children}</Link>
);

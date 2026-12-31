'use client';

import { useId, type ReactNode } from 'react';

import { Button } from './button';

export interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  const id = useId();
  return (
    <section className="ds-feedback" aria-labelledby={`${id}-empty-title`}>
      <h3 id={`${id}-empty-title`}>{title}</h3>
      <p>{description}</p>
      {action ? <div className="ds-row">{action}</div> : null}
    </section>
  );
}

export interface LoadingStateProps {
  label: string;
}

export function LoadingState({ label }: LoadingStateProps) {
  return (
    <div className="ds-feedback ds-row" role="status" aria-live="polite">
      <span className="ds-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export interface ErrorStateProps {
  title: string;
  message: string;
  retryLabel: string;
  onRetry?: () => void;
}

export function ErrorState({ title, message, retryLabel, onRetry }: ErrorStateProps) {
  const id = useId();
  return (
    <section className="ds-feedback" role="alert" aria-labelledby={`${id}-error-title`}>
      <h3 id={`${id}-error-title`}>{title}</h3>
      <p>{message}</p>
      {onRetry ? (
        <div className="ds-row">
          <Button variant="secondary" onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

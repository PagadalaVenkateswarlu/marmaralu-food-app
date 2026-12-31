'use client';

import type { InputHTMLAttributes } from 'react';

export interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id: string;
  label: string;
  helperText?: string;
  error?: string;
}

export function TextInput({
  id,
  label,
  helperText,
  error,
  className = '',
  ...props
}: TextInputProps) {
  const helperId = helperText ? `${id}-help` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [props['aria-describedby'], helperId, errorId].filter(Boolean).join(' ');

  return (
    <div className="ds-field">
      <label className="ds-label" htmlFor={id}>
        {label}
        {props.required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <input
        {...props}
        id={id}
        className={['ds-input', className].filter(Boolean).join(' ')}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={describedBy || undefined}
      />
      {helperText ? (
        <p className="ds-help" id={helperId}>
          {helperText}
        </p>
      ) : null}
      {error ? (
        <p className="ds-error" id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

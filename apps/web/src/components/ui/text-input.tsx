'use client';

'use client';

import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import type { InputHTMLAttributes } from 'react';
import { useState } from 'react';

export interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id: string;
  label: string;
  helperText?: string;
  error?: string;
  passwordToggleLabels?: { show: string; hide: string };
}

export function TextInput({
  id,
  label,
  helperText,
  error,
  passwordToggleLabels,
  className = '',
  type,
  ...props
}: TextInputProps) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const helperId = helperText ? `${id}-help` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [props['aria-describedby'], helperId, errorId].filter(Boolean).join(' ');
  const input = (
    <input
      {...props}
      id={id}
      type={type === 'password' && passwordVisible ? 'text' : type}
      className={['ds-input', className].filter(Boolean).join(' ')}
      aria-invalid={error ? true : props['aria-invalid']}
      aria-describedby={describedBy || undefined}
    />
  );

  return (
    <div className="ds-field">
      <label className="ds-label" htmlFor={id}>
        {label}
        {props.required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {type === 'password' && passwordToggleLabels ? (
        <div className="ds-input-with-action">
          {input}
          <button
            aria-label={passwordVisible ? passwordToggleLabels.hide : passwordToggleLabels.show}
            aria-pressed={passwordVisible}
            aria-controls={id}
            className="ds-password-toggle"
            disabled={props.disabled}
            type="button"
            onClick={() => setPasswordVisible((visible) => !visible)}
          >
            {passwordVisible ? (
              <EyeSlashIcon aria-hidden="true" className="ds-password-toggle__icon" />
            ) : (
              <EyeIcon aria-hidden="true" className="ds-password-toggle__icon" />
            )}
          </button>
        </div>
      ) : (
        input
      )}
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

'use client';

import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger';
export type ButtonSize = 'small' | 'large';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'size'> {
  variant?: ButtonVariant;
  buttonSize?: ButtonSize;
}

export function Button({
  variant = 'primary',
  buttonSize = 'large',
  type = 'button',
  className = '',
  ...props
}: ButtonProps) {
  const classes = ['ds-button', `ds-button--${variant}`, `ds-button--${buttonSize}`, className]
    .filter(Boolean)
    .join(' ');

  return <button className={classes} type={type} {...props} />;
}

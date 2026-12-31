import type { ReactNode } from 'react';

export interface IconLabelProps {
  icon: ReactNode;
  label: string;
}

export function IconLabel({ icon, label }: IconLabelProps) {
  return (
    <span className="ds-icon-label">
      <span className="ds-icon-label__icon" aria-hidden="true">
        {icon}
      </span>
      <span>{label}</span>
    </span>
  );
}

export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
}

const toneIcon: Record<StatusTone, string> = {
  success: '✓',
  warning: '!',
  danger: '×',
  neutral: '•',
};

export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  return (
    <span className={`ds-status-badge ds-status-badge--${tone}`}>
      <span aria-hidden="true">{toneIcon[tone]}</span>
      <span>{label}</span>
    </span>
  );
}

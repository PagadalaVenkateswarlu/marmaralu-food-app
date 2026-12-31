'use client';

import { useId } from 'react';

import { formatLocaleNumber } from '@maramaralu/i18n';
import type { LocaleCode } from '@maramaralu/i18n';

export interface QuantityStepperProps {
  label: string;
  locale: LocaleCode;
  accessibilityLabels: {
    increase: string;
    decrease: string;
  };
  value: number;
  onValueChange: (value: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unitLabel?: string;
  disabled?: boolean;
}

export function QuantityStepper({
  label,
  locale,
  accessibilityLabels,
  value,
  onValueChange,
  step = 1,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  unitLabel,
  disabled = false,
}: QuantityStepperProps) {
  const id = useId();
  const adjustValue = (direction: -1 | 1) => {
    const nextValue = Math.min(max, Math.max(min, value + direction * step));
    onValueChange(Number(nextValue.toPrecision(12)));
  };

  return (
    <div className="ds-field">
      <span className="ds-label" id={`${id}-quantity-label`}>
        {label}
      </span>
      <div className="ds-quantity" role="group" aria-labelledby={`${id}-quantity-label`}>
        <button
          type="button"
          aria-label={accessibilityLabels.decrease}
          disabled={disabled || value <= min}
          onClick={() => adjustValue(-1)}
        >
          −
        </button>
        <output aria-live="polite">
          {formatLocaleNumber(value, locale)}
          {unitLabel ? ` ${unitLabel}` : ''}
        </output>
        <button
          type="button"
          aria-label={accessibilityLabels.increase}
          disabled={disabled || value >= max}
          onClick={() => adjustValue(1)}
        >
          +
        </button>
      </div>
    </div>
  );
}

'use client';

import { TextInput } from './text-input';

export interface PickupValue {
  pickupDate: string;
  startTime: string;
  endTime: string;
}

export interface PickupSelectorProps {
  idPrefix: string;
  value: PickupValue;
  onChange: (value: PickupValue) => void;
  labels: {
    window: string;
    date: string;
    startTime: string;
    endTime: string;
  };
  minDate?: string;
}

export function PickupSelector({
  idPrefix,
  value,
  onChange,
  labels,
  minDate,
}: PickupSelectorProps) {
  const updateValue = (field: keyof PickupValue, fieldValue: string) => {
    onChange({ ...value, [field]: fieldValue });
  };

  return (
    <fieldset className="ds-pickup-fieldset">
      <legend className="ds-pickup-legend">{labels.window}</legend>
      <div className="ds-grid">
        <TextInput
          id={`${idPrefix}-date`}
          label={labels.date}
          type="date"
          min={minDate}
          required
          value={value.pickupDate}
          onChange={(event) => updateValue('pickupDate', event.currentTarget.value)}
        />
        <TextInput
          id={`${idPrefix}-start`}
          label={labels.startTime}
          type="time"
          required
          value={value.startTime}
          onChange={(event) => updateValue('startTime', event.currentTarget.value)}
        />
        <TextInput
          id={`${idPrefix}-end`}
          label={labels.endTime}
          type="time"
          required
          value={value.endTime}
          onChange={(event) => updateValue('endTime', event.currentTarget.value)}
        />
      </div>
    </fieldset>
  );
}

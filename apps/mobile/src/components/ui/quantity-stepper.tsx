import { useId } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatLocaleNumber } from '@maramaralu/i18n';
import type { LocaleCode } from '@maramaralu/i18n';
import { colors, radii, spacing, touchTarget, typography } from '../../theme/tokens';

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
    <View style={styles.container}>
      <Text nativeID={`${id}-label`} style={styles.label}>
        {label}
      </Text>
      <View style={styles.stepper} accessibilityLabelledBy={`${id}-label`}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabels.decrease}
          accessibilityState={{ disabled: disabled || value <= min }}
          disabled={disabled || value <= min}
          onPress={() => adjustValue(-1)}
          style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
        >
          <Text style={styles.controlSymbol}>−</Text>
        </Pressable>
        <Text accessibilityLiveRegion="polite" style={styles.value}>
          {formatLocaleNumber(value, locale)}
          {unitLabel ? ` ${unitLabel}` : ''}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabels.increase}
          accessibilityState={{ disabled: disabled || value >= max }}
          disabled={disabled || value >= max}
          onPress={() => adjustValue(1)}
          style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
        >
          <Text style={styles.controlSymbol}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  label: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  stepper: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'stretch',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.small,
    overflow: 'hidden',
  },
  stepButton: {
    width: touchTarget,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  controlSymbol: {
    color: colors.primaryStrong,
    fontSize: typography.subheading,
    fontWeight: '700',
  },
  value: {
    minWidth: 72,
    alignSelf: 'center',
    paddingHorizontal: spacing.sm,
    color: colors.text,
    fontSize: typography.body,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  pressed: {
    opacity: 0.75,
  },
});

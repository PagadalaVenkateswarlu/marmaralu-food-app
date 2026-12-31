import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps as NativeTextInputProps } from 'react-native';

import { colors, radii, spacing, touchTarget, typography } from '../../theme/tokens';

export interface TextInputFieldProps extends Omit<NativeTextInputProps, 'style'> {
  label: string;
  helperText?: string;
  error?: string;
}

export function TextInputField({
  label,
  helperText,
  error,
  accessibilityHint,
  ...inputProps
}: TextInputFieldProps) {
  const hint = error ?? helperText ?? accessibilityHint;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...inputProps}
        accessibilityLabel={label}
        accessibilityHint={hint}
        style={[styles.input, error ? styles.inputError : null]}
        placeholderTextColor={colors.muted}
      />
      {helperText ? <Text style={styles.help}>{helperText}</Text> : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '700',
  },
  input: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: '#7d8b81',
    borderRadius: radii.small,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: typography.body,
  },
  inputError: {
    borderColor: colors.danger,
  },
  help: {
    color: colors.muted,
    fontSize: typography.small,
  },
  error: {
    color: colors.danger,
    fontSize: typography.small,
    fontWeight: '700',
  },
});

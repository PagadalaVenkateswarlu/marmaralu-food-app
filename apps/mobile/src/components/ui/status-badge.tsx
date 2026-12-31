import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../theme/tokens';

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

const toneStyles = {
  success: { foreground: colors.primaryStrong, background: colors.successSurface },
  warning: { foreground: colors.warning, background: colors.warningSurface },
  danger: { foreground: colors.danger, background: colors.dangerSurface },
  neutral: { foreground: colors.text, background: colors.neutralSurface },
} satisfies Record<StatusTone, { foreground: string; background: string }>;

export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  const toneStyle = toneStyles[tone];

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      style={[styles.badge, { backgroundColor: toneStyle.background }]}
    >
      <Text accessibilityElementsHidden style={[styles.icon, { color: toneStyle.foreground }]}>
        {toneIcon[tone]}
      </Text>
      <Text style={[styles.label, { color: toneStyle.foreground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
  },
  icon: {
    fontSize: typography.body,
    fontWeight: '800',
  },
  label: {
    fontSize: typography.small,
    fontWeight: '700',
  },
});

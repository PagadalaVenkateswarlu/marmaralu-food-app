import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../theme/tokens';

export interface IconLabelProps {
  icon: ReactNode;
  label: string;
}

export function IconLabel({ icon, label }: IconLabelProps) {
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={label} style={styles.container}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.icon}>{icon}</View>
      </View>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  icon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  label: {
    color: colors.text,
    fontSize: typography.body,
    fontWeight: '600',
  },
});

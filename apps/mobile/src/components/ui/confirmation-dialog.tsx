import { Modal, StyleSheet, Text, View } from 'react-native';

import { Button } from './button';
import { colors, radii, shadows, spacing, typography } from '../../theme/tokens';

export interface ConfirmationDialogProps {
  visible: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onDismiss: () => void;
}

export function ConfirmationDialog({
  visible,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onDismiss,
}: ConfirmationDialogProps) {
  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View accessibilityViewIsModal style={styles.dialog}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
          <View style={styles.actions}>
            <Button label={cancelLabel} onPress={onDismiss} variant="secondary" />
            <Button label={confirmLabel} onPress={onConfirm} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    backgroundColor: 'rgba(17, 30, 22, 0.55)',
  },
  dialog: {
    width: '100%',
    maxWidth: 480,
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.large,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  title: {
    color: colors.text,
    fontSize: typography.subheading,
    fontWeight: '700',
  },
  description: {
    color: colors.muted,
    fontSize: typography.body,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});

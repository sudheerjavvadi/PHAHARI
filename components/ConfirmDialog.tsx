import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '../providers/AppProvider';
import { radius, spacing, typography } from '../theme/tokens';
import { DangerButton, SecondaryButton } from './Buttons';

export interface ConfirmDialogProps {
  readonly visible: boolean;
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
  readonly busy?: boolean;
  readonly testID?: string;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  busy = false,
  testID = 'confirm-dialog',
}: ConfirmDialogProps) {
  const { colors, reduceMotion } = useAppTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onCancel}
    >
      <Pressable
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
        onPress={onCancel}
        accessibilityLabel="Dismiss dialog"
      >
        <Pressable
          testID={testID}
          accessibilityRole="alert"
          accessibilityViewIsModal
          onPress={(event) => event.stopPropagation()}
          style={[
            styles.dialog,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
            maxFontSizeMultiplier={1.8}
          >
            {title}
          </Text>
          <Text
            style={[styles.message, { color: colors.secondary }]}
            maxFontSizeMultiplier={1.8}
          >
            {message}
          </Text>
          <View style={styles.actions}>
            <SecondaryButton
              label={cancelLabel}
              onPress={onCancel}
              disabled={busy}
              fullWidth
              testID={`${testID}-cancel`}
            />
            <DangerButton
              label={confirmLabel}
              onPress={onConfirm}
              loading={busy}
              fullWidth
              testID={`${testID}-confirm`}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.md,
  },
  title: {
    ...typography.title,
  },
  message: {
    ...typography.bodySm,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});

/**
 * One button component for the whole app, in three looks:
 *   - "primary": the single main action on a screen
 *   - "danger": destructive actions (Delete all)
 *   - "ghost": everything else
 */
import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import { colors, radius, space } from './theme';

type Variant = 'primary' | 'danger' | 'ghost';

interface Props {
  label: string;
  onPress: () => void;
  variant?: Variant;
  /** Shows a dimmed, non-pressable state while work is in progress. */
  busy?: boolean;
  style?: ViewStyle;
}

export function Button({ label, onPress, variant = 'ghost', busy = false, style }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy }}
      onPress={busy ? undefined : onPress}
      style={({ pressed }) => [
        styles.base,
        variants[variant],
        (pressed || busy) && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.label, { color: labelColor[variant] }]}>{label}</Text>
    </Pressable>
  );
}

const labelColor: Record<Variant, string> = {
  primary: colors.bg,
  danger: colors.delete,
  ghost: colors.text,
};

const variants = StyleSheet.create({
  primary: { backgroundColor: colors.text },
  danger: { backgroundColor: colors.deleteTint },
  ghost: { backgroundColor: colors.surfaceRaised },
});

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  label: { fontSize: 16, fontWeight: '600' },
});

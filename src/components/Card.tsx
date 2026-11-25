import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, spacing } from '../theme';

export interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  padded?: boolean;
  disabled?: boolean;
}

export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  padded = true,
  disabled = false,
}: CardProps) {
  const base = [styles.card, padded && styles.padded, style];

  if (!onPress && !disabled) return <View style={base}>{children}</View>;

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        base,
        disabled && styles.desabilitado,
        !disabled && pressed && styles.pressionado,
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  padded: { padding: spacing.lg },
  pressionado: { opacity: 0.85, transform: [{ scale: 0.995 }] },
  // Sem redução de opacidade: mantém o contraste AA do texto e do rótulo.
  desabilitado: { backgroundColor: colors.surfaceAlt, borderColor: colors.borderStrong },
});

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { FallbackProps } from 'react-error-boundary';
import { type as t, useTheme } from '../theme';
import { Icon } from './Icon';
import { PrimaryButton } from './ui';

export function ErrorFallback({ resetErrorBoundary, title }: FallbackProps & { title?: string }) {
  const p = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: p.bg }]} accessibilityRole="alert">
      <Icon name="paw" color={p.accent} size={40} />
      <Text style={[t.heading, { color: p.text }]}>{title ?? 'Something went wrong'}</Text>
      <Text style={[t.body, styles.center, { color: p.muted }]}>
        This part of the app hit an error. Your saved breeds are safe.
      </Text>
      <PrimaryButton label="Try again" onPress={resetErrorBoundary} style={styles.button} />
    </View>
  );
}

/** Smaller fallback used inside a details tab. */
export function TabErrorFallback({ resetErrorBoundary }: FallbackProps) {
  const p = useTheme();
  return (
    <View style={styles.tab} accessibilityRole="alert">
      <Text style={[t.bodyStrong, { color: p.text }]}>This tab couldn't be shown.</Text>
      <Text
        style={[t.bodyStrong, { color: p.accentText }]}
        accessibilityRole="button"
        onPress={resetErrorBoundary}>
        Try again
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  center: { textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: 12 },
  tab: { padding: 24, gap: 8, alignItems: 'center' },
});

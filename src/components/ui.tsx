import React, { memo, useEffect, useRef, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { cardShadow, fonts, radius, type as t, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Pressable that sinks slightly under the finger and springs back, on the
 * native driver. `pressDelay` keeps list cards from twitching when a touch
 * turns into a scroll.
 */
export function PressableScale({
  scaleTo = 0.96,
  pressDelay,
  style,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & {
  scaleTo?: number;
  pressDelay?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const springTo = (toValue: number) =>
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      speed: 40,
      bounciness: toValue === 1 ? 8 : 0,
    }).start();
  return (
    <AnimatedPressable
      {...rest}
      unstable_pressDelay={pressDelay}
      onPressIn={(e: GestureResponderEvent) => {
        springTo(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        springTo(1);
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale }] }]}>
      {children}
    </AnimatedPressable>
  );
}

/** Fades and lifts its content in on mount (e.g. when a tab is switched). */
export function FadeIn({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [v]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

export const Chip = memo(function Chip({
  label,
  selected,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const p = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={6}
      scaleTo={0.94}
      style={[styles.chip, { backgroundColor: selected ? p.primary : p.chip }]}>
      <Text style={[t.pill, { color: selected ? p.onPrimary : p.text }]}>{label}</Text>
    </PressableScale>
  );
});

/** Full-width dark button (primary action). */
export function PrimaryButton({
  label,
  onPress,
  style,
}: {
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const p = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      scaleTo={0.97}
      style={[styles.primary, { backgroundColor: p.primary }, style]}>
      <Text style={[t.button, { color: p.onPrimary }]}>{label}</Text>
    </PressableScale>
  );
}

export function RoundIconButton({
  icon,
  onPress,
  label,
  variant = 'card',
  badge,
  size = 44,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  /** card: on page background. glass: over a photo. */
  variant?: 'card' | 'glass';
  badge?: number;
  size?: number;
}) {
  const p = useTheme();
  const glass = variant === 'glass';
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge} active` : label}
      hitSlop={6}
      scaleTo={0.9}
      style={[
        styles.round,
        { width: size, height: size, borderRadius: size / 2 },
        glass ? styles.glass : [{ backgroundColor: p.card }, cardShadow(p)],
      ]}>
      <Icon name={icon} size={20} color={glass ? '#2B2B2B' : p.text} />
      {badge ? (
        <View style={[styles.badge, { backgroundColor: p.accent, borderColor: p.bg }]}>
          <Text style={[styles.badgeText, { color: p.onAccent }]}>{badge}</Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

/** Small rounded label: grey, crimson, or translucent white over a photo. */
export function Pill({ label, tone = 'grey' }: { label: string; tone?: 'grey' | 'accent' | 'photo' }) {
  const p = useTheme();
  const bg = tone === 'accent' ? p.accent : tone === 'photo' ? 'rgba(255,255,255,0.92)' : p.chip;
  const fg = tone === 'accent' ? p.onAccent : tone === 'photo' ? '#2B2B2B' : p.text;
  return (
    <View style={[tone === 'photo' ? styles.photoPill : styles.pill, { backgroundColor: bg }]}>
      <Text style={[tone === 'photo' ? t.tiny : t.pill, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Labelled 5-segment bar for the Traits tab. */
export const TraitScale = memo(function TraitScale({
  label,
  value,
}: {
  label: string;
  value: number | null;
}) {
  const p = useTheme();
  const v = value ?? 0;
  return (
    <View
      style={styles.scaleRow}
      accessible
      accessibilityRole="text"
      accessibilityLabel={value === null ? `${label}: unknown` : `${label}: ${value} out of 5`}>
      <Text style={[t.body, styles.scaleLabel, { color: p.text }]}>{label}</Text>
      <View style={styles.segments}>
        {[1, 2, 3, 4, 5].map(i => (
          <View
            key={i}
            style={[styles.segment, { backgroundColor: i <= v ? p.primary : p.track }]}
          />
        ))}
      </View>
      <Text style={[t.label, styles.scaleValue, { color: p.muted }]}>
        {value === null ? '–' : `${value}/5`}
      </Text>
    </View>
  );
});

export function Tag({ label }: { label: string }) {
  const p = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: p.chip }]}>
      <Text style={[t.pill, { color: p.text }]}>{label}</Text>
    </View>
  );
}

/** Small grey label over a value, as in the details info row. */
export function InfoCell({ label, value }: { label: string; value: string }) {
  const p = useTheme();
  return (
    <View style={styles.infoCell} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={[t.label, { color: p.muted }]}>{label}</Text>
      <Text style={[t.value, { color: p.text }]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 8 },
  primary: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  round: { alignItems: 'center', justifyContent: 'center' },
  glass: { backgroundColor: 'rgba(255,255,255,0.88)' },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 13 },
  pill: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 7 },
  photoPill: { borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4 },
  scaleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 28 },
  scaleLabel: { flex: 1 },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { width: 24, height: 8, borderRadius: 4 },
  scaleValue: { width: 28, textAlign: 'right' },
  tag: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  infoCell: { flex: 1, gap: 2 },
});

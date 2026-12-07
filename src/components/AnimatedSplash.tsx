import React, { useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import BootSplash, { type Manifest } from 'react-native-bootsplash';
import { fonts } from '../theme';

const manifest: Manifest = require('../../assets/bootsplash/manifest.json');
const LOGO = manifest.logo.width;

/**
 * JS copy of the native splash, laid out pixel-for-pixel on top of it by
 * useHideAnimation. Once the app is `ready` (cached breeds are in the store)
 * the native splash is hidden underneath and this one plays:
 *   1. paw "presses" in and springs back while two rings ripple out
 *   2. the name slides up into place
 *   3. the logo zooms slightly as the whole layer fades, revealing the list
 * About 1s in total, all on the native driver, so it never blocks JS work.
 */
export function AnimatedSplash({
  ready,
  onDone,
}: {
  ready: boolean;
  onDone: () => void;
}) {
  const logoScale = useRef(new Animated.Value(1)).current;
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const title = useRef(new Animated.Value(0)).current;
  const exit = useRef(new Animated.Value(0)).current;

  const { container, logo } = BootSplash.useHideAnimation({
    manifest,
    logo: require('../../assets/bootsplash/logo.png'),
    ready,
    animate: () => {
      const ripple = (v: Animated.Value, delay: number) =>
        Animated.timing(v, {
          toValue: 1,
          duration: 700,
          delay,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        });

      Animated.sequence([
        Animated.parallel([
          Animated.sequence([
            Animated.timing(logoScale, {
              toValue: 0.86,
              duration: 140,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.spring(logoScale, {
              toValue: 1,
              friction: 4,
              tension: 140,
              useNativeDriver: true,
            }),
          ]),
          ripple(ring1, 120),
          ripple(ring2, 280),
          Animated.timing(title, {
            toValue: 1,
            duration: 420,
            delay: 200,
            easing: Easing.out(Easing.back(1.4)),
            useNativeDriver: true,
          }),
        ]),
        Animated.delay(120),
        Animated.timing(exit, {
          toValue: 1,
          duration: 320,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start(() => onDone());
    },
  });

  const ringStyle = (v: Animated.Value) => ({
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
  });

  return (
    <Animated.View
      {...container}
      style={[
        container.style,
        { opacity: exit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) },
      ]}
      pointerEvents="none">
      <View style={styles.center}>
        <Animated.View style={[styles.ring, ringStyle(ring1)]} />
        <Animated.View style={[styles.ring, ringStyle(ring2)]} />
      </View>
      <Animated.Image
        {...logo}
        style={[
          logo.style,
          {
            transform: [
              {
                scale: Animated.multiply(
                  logoScale,
                  exit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }),
                ),
              },
            ],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.titleWrap,
          {
            opacity: title,
            transform: [
              { translateY: title.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
            ],
          },
        ]}>
        <Animated.Text style={styles.title}>Breed Explorer</Animated.Text>
        <Animated.Text style={styles.subtitle}>Every dog breed, even offline</Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: LOGO,
    height: LOGO,
    borderRadius: LOGO / 2,
    backgroundColor: '#C23B4E',
  },
  titleWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    marginTop: LOGO / 2 + 22,
    alignItems: 'center',
    gap: 2,
  },
  title: { fontFamily: fonts.semibold, fontSize: 22, color: '#2B2B2B', letterSpacing: -0.3 },
  subtitle: { fontFamily: fonts.regular, fontSize: 13, color: '#6B6B6B' },
});

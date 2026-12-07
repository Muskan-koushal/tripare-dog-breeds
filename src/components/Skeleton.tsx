import React, { memo, useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme';

/**
 * One shared, native-driven clock for every skeleton on screen: twenty
 * placeholders cost one animation, and they all shimmer in step.
 */
const progress = new Animated.Value(0);
let users = 0;
let loop: Animated.CompositeAnimation | null = null;

function useSharedShimmer() {
  useEffect(() => {
    users += 1;
    if (users === 1) {
      progress.setValue(0);
      loop = Animated.loop(
        Animated.timing(progress, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      );
      loop.start();
    }
    return () => {
      users -= 1;
      if (users === 0) {
        loop?.stop();
        loop = null;
      }
    };
  }, []);
}

let gradientId = 0;

/** Grey block with a soft highlight sweeping across it. */
export const Skeleton = memo(function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const p = useTheme();
  const [width, setWidth] = useState(0);
  const [id] = useState(() => `shimmer${(gradientId += 1)}`);
  useSharedShimmer();

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const band = Math.max(80, width * 0.6);
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-band, width + band],
  });
  const highlight = '#FFFFFF';
  const peak = p.scheme === 'dark' ? 0.07 : 0.55;

  return (
    <View
      style={[styles.base, { backgroundColor: p.track }, style]}
      onLayout={onLayout}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {width > 0 ? (
        <Animated.View style={[styles.band, { width: band, transform: [{ translateX }] }]}>
          <Svg width={band} height="100%">
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={highlight} stopOpacity={0} />
                <Stop offset="0.5" stopColor={highlight} stopOpacity={peak} />
                <Stop offset="1" stopColor={highlight} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id})`} />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  base: { overflow: 'hidden' },
  band: { position: 'absolute', top: 0, bottom: 0, left: 0 },
});

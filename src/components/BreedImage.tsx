import React, { memo, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  PixelRatio,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { fallbackChain, pickVariant, type ImageVariant } from '../helper/imageVariant';
import type { BreedImage as Photo } from '../models/breed';
import { useAppSelector } from '../redux/store';
import { useTheme } from '../theme';
import { Icon } from './Icon';
import { Skeleton } from './Skeleton';

/** URLs already decoded this session: these render at once, with no fade or skeleton. */
const loaded = new Set<string>();
/** A cached image usually arrives well within this; only show the shimmer after it. */
const SKELETON_DELAY_MS = 160;
/**
 * Android decodes at view size x this. Fresco's power-of-two downsampling can
 * land up to 1.33x below its target; 1.5x keeps the bitmap >= screen pixels.
 */
const DECODE_MARGIN = 1.5;
/** Loads faster than this came from cache: paint directly instead of fading. */
const FADE_THRESHOLD_MS = 120;

interface Props {
  image: Photo | undefined;
  /** Rendered size in dp: picks the lightest variant that is still pixel-perfect. */
  width: number;
  height: number;
  /** Force a variant (e.g. `original` for full screen). */
  variant?: ImageVariant;
  fit?: 'cover' | 'contain';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  /** Transparent backdrop (full-screen viewer) instead of the grey tile. */
  bare?: boolean;
  /**
   * List mode: no shimmer, no fade, no state change on load; the photo simply
   * appears on the grey tile. Cards are prefetched, and during a fling this
   * keeps every image load from costing UI-thread work (mounts, animations).
   */
  lightweight?: boolean;
}

/**
 * Always-sharp photo.
 *  - The variant is chosen so it has at least one real pixel per screen pixel
 *    (see pickVariant): never stretched, never soft. Big views get the original.
 *  - No blurry stand-ins: while it loads, only a sharp image of the same photo
 *    that is already on screen elsewhere (e.g. the list card under the
 *    details hero) is shown underneath; otherwise a skeleton.
 *  - Offline and not cached: falls back to the next smaller variant that
 *    loads (list images are all prefetched), then to a paw.
 *  - Decoded near the view's pixel size (resizeMethod="resize" x 1.5): at
 *    least full screen resolution, for a fraction of the memory and GPU
 *    upload cost of decoding the whole file.
 */
export const BreedImage = memo(function BreedImage(props: Props) {
  const p = useTheme();
  const isOnline = useAppSelector(s => s.sync.isOnline);
  const { image, width, height, style, bare } = props;
  const variant = props.variant ?? pickVariant(width, height, PixelRatio.get());
  const chain = image ? fallbackChain(image, variant) : [];

  return (
    <View
      style={[{ width, height }, styles.frame, !bare && { backgroundColor: p.track }, style]}>
      {chain.length ? (
        // Keyed by the best URL only, so a recycled list cell showing another
        // dog starts fresh, while re-renders and connectivity changes don't.
        <Layers
          key={chain[0]}
          chain={chain}
          fit={props.fit ?? 'cover'}
          accessibilityLabel={props.accessibilityLabel}
          showSkeleton={!bare && !props.lightweight}
          animate={!props.lightweight}
          isOnline={isOnline}
        />
      ) : (
        <Paw />
      )}
    </View>
  );
});

function Layers({
  chain,
  fit,
  accessibilityLabel,
  showSkeleton,
  animate,
  isOnline,
}: {
  chain: string[];
  fit: 'cover' | 'contain';
  accessibilityLabel?: string;
  showSkeleton: boolean;
  animate: boolean;
  isOnline: boolean;
}) {
  // Stand-in while the best variant loads: only a smaller variant with the SAME
  // framing. The thumb is a square crop, so showing it under a full photo
  // makes the image visibly zoom out and refocus when the real one lands.
  // Fixed at mount so a source never swaps mid-load (that would restart it).
  const [preview] = useState(
    () => chain.slice(1, thumbIndex(chain)).find(u => loaded.has(u)) ?? null,
  );
  const [attempt, setAttempt] = useState(0);
  const main = chain[attempt];
  const instant = !animate || (attempt === 0 && loaded.has(main));

  const [mainShown, setMainShown] = useState(instant);
  const [failed, setFailed] = useState(false);
  const [skeleton, setSkeleton] = useState(false);
  const opacity = useRef(new Animated.Value(instant ? 1 : 0)).current;
  const startedAt = useRef(Date.now());

  // Delay the shimmer so cached images never flash it for a frame.
  useEffect(() => {
    if (!showSkeleton || instant || preview) {
      return;
    }
    const t = setTimeout(() => setSkeleton(true), SKELETON_DELAY_MS);
    return () => clearTimeout(t);
    // Only on mount: later state changes hide it via the render condition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back online after falling back: try the best variant again.
  const wasOnline = useRef(isOnline);
  useEffect(() => {
    if (isOnline && !wasOnline.current && (failed || attempt > 0)) {
      startedAt.current = Date.now();
      if (animate) {
        opacity.setValue(0);
        setMainShown(false);
      }
      setFailed(false);
      setAttempt(0);
    }
    wasOnline.current = isOnline;
  }, [isOnline, failed, attempt, opacity, animate]);

  const onLoad = () => {
    loaded.add(main);
    if (mainShown || !animate) {
      return;
    }
    if (Date.now() - startedAt.current < FADE_THRESHOLD_MS) {
      opacity.setValue(1);
      setMainShown(true);
      return;
    }
    Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }).start(() =>
      setMainShown(true),
    );
  };

  const onError = () => {
    if (attempt + 1 < chain.length) {
      startedAt.current = Date.now();
      setAttempt(attempt + 1);
    } else {
      setFailed(true);
    }
  };

  if (failed && !preview) {
    return <Paw />;
  }
  return (
    <>
      {showSkeleton && skeleton && !mainShown && !preview ? (
        <Skeleton style={StyleSheet.absoluteFill} />
      ) : null}
      {preview && !mainShown ? (
        <Image
          source={{ uri: preview }}
          style={StyleSheet.absoluteFill}
          resizeMode={fit}
          resizeMethod="resize"
          resizeMultiplier={DECODE_MARGIN}
          fadeDuration={0}
          accessibilityIgnoresInvertColors
        />
      ) : null}
      {!failed ? (
        <Animated.Image
          key={main}
          source={{ uri: main, cache: 'force-cache' }}
          style={[StyleSheet.absoluteFill, { opacity }]}
          resizeMode={fit}
          resizeMethod="resize"
          resizeMultiplier={DECODE_MARGIN}
          fadeDuration={0}
          onLoad={onLoad}
          onError={onError}
          accessible={!!accessibilityLabel}
          accessibilityLabel={accessibilityLabel}
          accessibilityIgnoresInvertColors
        />
      ) : null}
    </>
  );
}

/** The thumb is always last in a chain (when present); exclude it from previews. */
function thumbIndex(chain: string[]): number {
  return chain.length > 1 ? chain.length - 1 : chain.length;
}

function Paw() {
  const p = useTheme();
  return (
    <View style={[StyleSheet.absoluteFill, styles.paw, { backgroundColor: p.accentSoft }]}>
      <Icon name="paw" color={p.accent} size={28} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  paw: { alignItems: 'center', justifyContent: 'center' },
});

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BreedImage } from '../../components/BreedImage';
import { RoundIconButton } from '../../components/ui';
import { urlFor } from '../../helper/imageVariant';
import type { Breed, BreedImage as Img } from '../../models/breed';
import { cardShadow, radius, type as t, useTheme } from '../../theme';

const PAGER_HEIGHT = 270;
const THUMB = 62;

const SOURCE_NAMES: Record<string, string> = { wikimedia_commons: 'Wikimedia Commons' };

/**
 * Images: the pager and the full-screen viewer show the original upload; the
 * thumbnail strip uses the pixel-perfect variant for its 62dp tiles.
 */
export function GalleryTab({ breed }: { breed: Breed }) {
  const p = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Matches the details panel's horizontal padding (22 each side).
  const pageWidth = width - 44;
  const [index, setIndex] = useState(0);

  // Warm the neighbours' originals so the next swipe lands on a ready photo
  // (painted instantly, no placeholder) instead of starting the download then.
  useEffect(() => {
    for (const i of [index + 1, index - 1]) {
      const img = breed.images[i];
      if (img) {
        Image.prefetch(urlFor(img, 'original')).catch(() => undefined);
      }
    }
  }, [index, breed.images]);
  const [fullscreen, setFullscreen] = useState<Img | null>(null);
  const pager = useRef<FlatList<Img>>(null);
  const images = breed.images;

  const onScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      setIndex(Math.round(e.nativeEvent.contentOffset.x / pageWidth));
    },
    [pageWidth],
  );

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(images.length - 1, i));
    pager.current?.scrollToIndex({ index: next, animated: true });
    setIndex(next);
  };

  if (images.length === 0) {
    return <Text style={[t.body, { color: p.muted }]}>No photos for this breed yet.</Text>;
  }
  const current = images[index] ?? images[0];
  const a = current.attribution;

  return (
    <View style={styles.wrap}>
      <View style={[styles.pagerWrap, { width: pageWidth }]}>
        <FlatList
          ref={pager}
          data={images}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={img => img.id}
          onMomentumScrollEnd={onScrollEnd}
          getItemLayout={(_, i) => ({ length: pageWidth, offset: pageWidth * i, index: i })}
          initialNumToRender={2}
          windowSize={3}
          renderItem={({ item, index: i }) => (
            <Pressable
              onPress={() => setFullscreen(item)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`Photo ${i + 1} of ${images.length}. Opens full size.`}>
              <BreedImage image={item} variant="original" width={pageWidth} height={PAGER_HEIGHT} />
            </Pressable>
          )}
        />
        <View style={styles.navLeft}>
          <RoundIconButton icon="chevronLeft" label="Previous photo" onPress={() => goTo(index - 1)} />
        </View>
        <View style={styles.navRight}>
          <RoundIconButton icon="chevronRight" label="Next photo" onPress={() => goTo(index + 1)} />
        </View>
        <View style={styles.counter}>
          <Text style={[t.label, styles.white]}>
            {index + 1} / {images.length}
          </Text>
        </View>
      </View>

      <View style={[styles.attr, { backgroundColor: p.card }, cardShadow(p)]}>
        <Text style={[t.bodyStrong, { color: p.text }]}>
          Photo by {a.author ?? 'unknown author'}
        </Text>
        <View style={styles.links}>
          {a.license ? (
            a.licenseUrl ? (
              <Text
                style={[t.label, styles.link, { color: p.accentText }]}
                accessibilityRole="link"
                onPress={() => a.licenseUrl && Linking.openURL(a.licenseUrl)}>
                {a.license}
              </Text>
            ) : (
              <Text style={[t.label, { color: p.muted }]}>{a.license}</Text>
            )
          ) : null}
          {a.sourceUrl ? (
            <Text
              style={[t.label, styles.link, { color: p.accentText }]}
              accessibilityRole="link"
              onPress={() => a.sourceUrl && Linking.openURL(a.sourceUrl)}>
              {(a.source && SOURCE_NAMES[a.source]) ?? a.source ?? 'Source'}
            </Text>
          ) : null}
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
        {images.map((img, i) => (
          <Pressable
            key={img.id}
            onPress={() => goTo(i)}
            accessibilityRole="button"
            accessibilityState={{ selected: i === index }}
            accessibilityLabel={`Show photo ${i + 1}`}
            style={[styles.thumbBtn, { borderColor: i === index ? p.accent : 'transparent' }]}>
            <BreedImage image={img} width={THUMB} height={THUMB} />
          </Pressable>
        ))}
      </ScrollView>

      <Modal
        visible={fullscreen !== null}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setFullscreen(null)}>
        <View style={styles.modal}>
          {fullscreen ? (
            <BreedImage
              image={fullscreen}
              variant="original"
              fit="contain"
              bare
              width={width}
              height={height}
              accessibilityLabel="Full size photo"
            />
          ) : null}
          <View style={[styles.close, { top: insets.top + 8 }]}>
            <RoundIconButton icon="close" label="Close photo" onPress={() => setFullscreen(null)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  pagerWrap: { height: PAGER_HEIGHT, borderRadius: 24, overflow: 'hidden' },
  navLeft: { position: 'absolute', left: 10, top: 110 },
  navRight: { position: 'absolute', right: 10, top: 110 },
  counter: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    backgroundColor: 'rgba(21,25,27,0.72)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  white: { color: '#FFFFFF' },
  attr: { borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 12, gap: 6 },
  links: { flexDirection: 'row', gap: 16 },
  link: { textDecorationLine: 'underline', paddingVertical: 4 },
  thumbs: { gap: 8 },
  thumbBtn: { borderWidth: 3, borderRadius: 16, overflow: 'hidden' },
  modal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' },
  close: { position: 'absolute', right: 20 },
});

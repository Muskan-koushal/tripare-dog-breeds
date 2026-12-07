import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { ErrorBoundary } from 'react-error-boundary';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BreedImage } from '../components/BreedImage';
import { TabErrorFallback } from '../components/ErrorFallback';
import { FadeIn, InfoCell, Pill, RoundIconButton } from '../components/ui';
import {
  capitalize,
  formatRange,
  overallRange,
  shortGroupName,
} from '../helper/derive';
import type { ScreenProps } from '../navigation/types';
import { breedSelectors, groupSelectors, selectSync } from '../redux/selectors';
import { refreshBreed } from '../redux/slices';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { radius, type as t, useTheme } from '../theme';
import { GalleryTab } from './details/GalleryTab';
import { OverviewTab } from './details/OverviewTab';
import { TraitsTab } from './details/TraitsTab';

type TabKey = 'overview' | 'traits' | 'gallery';
const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'traits', label: 'Traits' },
  { key: 'gallery', label: 'Gallery' },
];
/** Height of the compact top bar below the status bar. */
const BAR = 60;
/** Tabs row height incl. its vertical padding (12 + 48 + 12). */
const TABS_HEIGHT = 72;

export function BreedDetailsScreen({ route, navigation }: ScreenProps<'BreedDetails'>) {
  const { id, name } = route.params;
  const p = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const dispatch = useAppDispatch();
  const breed = useAppSelector(s => breedSelectors.selectById(s, id));
  const group = useAppSelector(s =>
    breed?.groupId ? groupSelectors.selectById(s, breed.groupId) : undefined,
  );
  const { isOnline } = useAppSelector(selectSync);
  const [tab, setTab] = useState<TabKey>('overview');

  // All scroll-linked motion runs on the UI thread (native driver); JS only
  // hears about it when the bar crosses the threshold (to tint the status bar).
  const scrollY = useRef(new Animated.Value(0)).current;
  const heroHeight = Math.round(Math.min(460, height * 0.46));
  const barHeight = insets.top + BAR;
  // Scroll offset at which the sheet's top edge reaches the bottom of the bar.
  const solidAt = heroHeight - radius.sheet - barHeight;
  const [barSolid, setBarSolid] = useState(false);
  const barSolidRef = useRef(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const offsetRef = useRef(0);
  const stickYRef = useRef(0);
  useEffect(() => {
    const sub = scrollY.addListener(({ value }) => {
      offsetRef.current = value;
      const solid = value > solidAt - 20;
      if (solid !== barSolidRef.current) {
        barSolidRef.current = solid;
        setBarSolid(solid);
      }
    });
    return () => scrollY.removeListener(sub);
  }, [scrollY, solidAt]);

  // Sliding tab indicator.
  const [tabsWidth, setTabsWidth] = useState(0);
  const tabAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(tabAnim, {
      toValue: TABS.findIndex(x => x.key === tab),
      useNativeDriver: true,
      speed: 18,
      bounciness: 6,
    }).start();
  }, [tab, tabAnim]);

  // Enrich/refresh this one breed in the background; cached data shows meanwhile.
  useEffect(() => {
    if (isOnline) {
      dispatch(refreshBreed(id));
    }
  }, [dispatch, id, isOnline]);

  if (!breed) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: p.bg, paddingTop: insets.top }]}>
        <Text style={[t.h2, { color: p.text }]}>{name || 'This breed'} isn't available</Text>
        <Text style={[t.body, { color: p.muted }]}>It may have been removed in the last sync.</Text>
      </View>
    );
  }

  const weight = overallRange(breed.maleWeight, breed.femaleWeight);
  const heightRange = overallRange(breed.maleHeight, breed.femaleHeight);
  const subtitle = breed.origin.country;

  const share = () =>
    Share.share({
      message: `${breed.name}${group ? ` (${group.name})` : ''}: ${breed.description}`,
    }).catch(() => undefined);

  // Photo drifts at half speed (parallax) and stretches on iOS pull-down.
  const heroStyle = {
    transform: [
      {
        translateY: scrollY.interpolate({
          inputRange: [-heroHeight, 0, heroHeight],
          outputRange: [-heroHeight / 2, 0, heroHeight * 0.4],
          extrapolateRight: 'clamp' as const,
        }),
      },
      {
        scale: scrollY.interpolate({
          inputRange: [-heroHeight, 0],
          outputRange: [2, 1],
          extrapolate: 'clamp' as const,
        }),
      },
    ],
  };
  const barOpacity = scrollY.interpolate({
    inputRange: [solidAt - 50, solidAt],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const segment = tabsWidth > 0 ? (tabsWidth - 8) / TABS.length : 0;

  return (
    <View style={[styles.flex, { backgroundColor: p.card }]}>
      <StatusBar
        animated
        barStyle={barSolid && p.scheme === 'light' ? 'dark-content' : 'light-content'}
      />
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
          useNativeDriver: true,
        })}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        stickyHeaderIndices={[2]}
        showsVerticalScrollIndicator={false}>
        {/* 0: full-bleed photo, drawn under the status bar */}
        <Animated.View style={[{ height: heroHeight }, heroStyle]}>
          <BreedImage
            image={breed.images[0]}
            variant="original"
            width={width}
            height={heroHeight}
            accessibilityLabel={`Photo of a ${breed.name}`}
          />
          {/* Scrim keeps the light status bar and buttons legible on bright photos. */}
          <Svg
            style={[styles.scrim, { height: insets.top + 110 }]}
            width="100%"
            height={insets.top + 110}
            pointerEvents="none">
            <Defs>
              <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#000" stopOpacity={0.45} />
                <Stop offset="1" stopColor="#000" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#scrim)" />
          </Svg>
          {breed.images.length > 1 ? (
            <View style={styles.photoCount}>
              <Pill label={`${breed.images.length} photos`} tone="photo" />
            </View>
          ) : null}
        </Animated.View>

        {/* 1: sheet header overlapping the photo */}
        <View style={[styles.sheet, { backgroundColor: p.card }]}>
          {/* Title gets the full width (long names wrap between words), with
              the pills on their own row below, so long group names such as
              "Foundation Stock Service" can never squeeze the title. */}
          <View style={styles.titleBlock}>
            <Text style={[t.title, { color: p.text }]} accessibilityRole="header">
              {breed.name}
            </Text>
            {subtitle ? <Text style={[t.meta, { color: p.muted }]}>{subtitle}</Text> : null}
            <View style={styles.pills}>
              {breed.sizeBand ? <Pill label={capitalize(breed.sizeBand)} /> : null}
              {group ? <Pill label={shortGroupName(group.name)} tone="accent" /> : null}
            </View>
          </View>
          <View style={styles.infoRow}>
            <InfoCell label="Life span" value={formatRange(breed.life, 'yrs')} />
            <InfoCell label="Weight" value={formatRange(weight, 'kg')} />
            <InfoCell label="Height" value={formatRange(heightRange, 'cm')} />
          </View>
        </View>

        {/* 2: sticky tabs. A transparent spacer of the bar's height, pulled up
            over the sheet with a negative margin, makes the tabs stick just
            below the fixed top bar instead of under it. */}
        <View
          style={{ marginTop: -barHeight }}
          pointerEvents="box-none"
          onLayout={e => {
            stickYRef.current = e.nativeEvent.layout.y;
          }}>
          <View style={{ height: barHeight }} pointerEvents="none" />
          <View style={[styles.tabsWrap, { backgroundColor: p.card }]}>
            <View
              style={[styles.tabs, { backgroundColor: p.chip }]}
              accessibilityRole="tablist"
              onLayout={e => setTabsWidth(e.nativeEvent.layout.width)}>
              {segment > 0 ? (
                <Animated.View
                  style={[
                    styles.indicator,
                    {
                      width: segment,
                      backgroundColor: p.primary,
                      transform: [
                        {
                          translateX: tabAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, segment],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              ) : null}
              {TABS.map(tb => {
                const selected = tb.key === tab;
                return (
                  <Pressable
                    key={tb.key}
                    onPress={() => {
                      // Tabs are stuck: start the new tab at its top, not mid-content.
                      if (offsetRef.current > stickYRef.current) {
                        scrollRef.current?.scrollTo({ y: stickYRef.current, animated: false });
                      }
                      setTab(tb.key);
                    }}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    style={styles.tab}>
                    <Text style={[t.bodyStrong, { color: selected ? p.onPrimary : p.muted }]}>
                      {tb.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* 3: tab content */}
        {/* Tall enough that the tabs can always reach the bar: switching to a
            short tab never makes the page jump. */}
        <View
          style={[
            styles.panel,
            { backgroundColor: p.card, minHeight: height - barHeight - TABS_HEIGHT },
          ]}>
          <ErrorBoundary FallbackComponent={TabErrorFallback} resetKeys={[tab, breed.id]}>
            <FadeIn key={tab}>
              {tab === 'overview' && <OverviewTab breed={breed} />}
              {tab === 'traits' && <TraitsTab breed={breed} />}
              {tab === 'gallery' && <GalleryTab breed={breed} />}
            </FadeIn>
          </ErrorBoundary>
        </View>
      </Animated.ScrollView>

      {/* Fixed top bar: fades to solid once the photo has scrolled away. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.barBg,
          {
            height: barHeight,
            backgroundColor: p.card,
            borderBottomColor: p.border,
            opacity: barOpacity,
          },
        ]}
      />
      <View style={[styles.topBar, { top: insets.top + 8 }]} pointerEvents="box-none">
        <RoundIconButton
          icon="chevronLeft"
          variant="glass"
          label="Back to breeds"
          onPress={() => navigation.goBack()}
        />
        <Animated.Text
          style={[t.heading, styles.barTitle, { color: p.text, opacity: barOpacity }]}
          numberOfLines={1}
          importantForAccessibility="no">
          {breed.name}
        </Animated.Text>
        <RoundIconButton icon="share" variant="glass" label="Share breed" onPress={share} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  barBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  barTitle: { flex: 1, textAlign: 'center' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0 },
  photoCount: { position: 'absolute', right: 16, bottom: 44 },
  sheet: {
    marginTop: -radius.sheet,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 4,
    gap: 18,
  },
  titleBlock: { gap: 2 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 10 },
  infoRow: { flexDirection: 'row', gap: 12 },
  tabsWrap: { paddingHorizontal: 20, paddingVertical: 12 },
  tabs: { flexDirection: 'row', borderRadius: 24, padding: 4 },
  indicator: { position: 'absolute', top: 4, bottom: 4, left: 4, borderRadius: 20 },
  tab: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  panel: { paddingHorizontal: 22 },
});

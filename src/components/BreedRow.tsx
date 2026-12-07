import React, { memo, useMemo } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { capitalize, formatRange, overallRange } from '../helper/derive';
import type { Breed } from '../models/breed';
import { cardShadow, radius, type as t, useTheme } from '../theme';
import { BreedImage } from './BreedImage';
import { Skeleton } from './Skeleton';
import { Pill, PressableScale } from './ui';
import { CARD_IMAGE_HEIGHT, GRID_GAP, GRID_PADDING, cardWidthFor } from '../helper/layout';

export { CARD_IMAGE_HEIGHT, GRID_GAP, GRID_PADDING };

/** Width of one grid card in dp; drives which image variant is requested. */
export function useCardWidth(): number {
  const { width } = useWindowDimensions();
  return cardWidthFor(width);
}

/** "Medium coat · 12–25 kg", built once per breed; cards only read strings. */
export function breedMeta(b: Breed): string {
  const parts: string[] = [];
  if (b.coatFilter !== 'unknown') {
    parts.push(`${capitalize(b.coatFilter)} coat`);
  }
  const w = overallRange(b.maleWeight, b.femaleWeight);
  if (w) {
    parts.push(formatRange(w, 'kg'));
  }
  return parts.join(' · ');
}

interface CardProps {
  breed: Breed;
  /** Card width in dp, computed once by the list (see useCardWidth). */
  width: number;
  matchedAlias: string | null;
  column: 0 | 1;
  onPress: (id: string, name: string) => void;
}

/**
 * Rows are heavy (nested traits, coat, origin, up to 10 images x 4 URLs), but
 * a card renders one thumb, one pill and two strings. memo + a stable onPress
 * keep recycled cells from re-rendering while scrolling.
 */
export const BreedCard = memo(function BreedCard({
  breed,
  width,
  matchedAlias,
  column,
  onPress,
}: CardProps) {
  const p = useTheme();
  const size = breed.sizeBand ? capitalize(breed.sizeBand) : null;
  const meta = useMemo(() => breedMeta(breed), [breed]);
  return (
    <View
      style={[
        styles.cell,
        column === 0
          ? { paddingLeft: GRID_PADDING, paddingRight: GRID_GAP / 2 }
          : { paddingLeft: GRID_GAP / 2, paddingRight: GRID_PADDING },
      ]}
    >
      <PressableScale
        onPress={() => onPress(breed.id, breed.name)}
        accessibilityRole="button"
        accessibilityLabel={`${breed.name}. ${size ? `${size}. ` : ''}${meta}`}
        accessibilityHint="Opens breed details"
        pressDelay={70}
        scaleTo={0.97}
        style={[styles.card, { backgroundColor: p.card }, cardShadow(p)]}
      >
        <View style={styles.clip}>
          <View>
            <BreedImage
              image={breed.images[0]}
              lightweight
              width={width}
              height={CARD_IMAGE_HEIGHT}
            />
            {size ? (
              <View style={styles.pill}>
                <Pill label={size} tone="photo" />
              </View>
            ) : null}
          </View>
          <View style={styles.body}>
            <Text style={[t.cardTitle, { color: p.text }]} numberOfLines={1}>
              {breed.name}
            </Text>
            {matchedAlias ? (
              <Text style={[t.meta, { color: p.accentText }]} numberOfLines={1}>
                Also: {matchedAlias}
              </Text>
            ) : (
              <Text style={[t.meta, { color: p.muted }]} numberOfLines={1}>
                {meta}
              </Text>
            )}
          </View>
        </View>
      </PressableScale>
    </View>
  );
});

/** Loading stand-in shaped exactly like BreedCard, so nothing jumps on load. */
export function SkeletonCard({ column }: { column: 0 | 1 }) {
  const p = useTheme();
  return (
    <View
      style={[
        styles.cell,
        styles.flex,
        column === 0
          ? { paddingLeft: GRID_PADDING, paddingRight: GRID_GAP / 2 }
          : { paddingLeft: GRID_GAP / 2, paddingRight: GRID_PADDING },
      ]}>
      <View style={[styles.card, { backgroundColor: p.card }, cardShadow(p)]}>
        <View style={styles.clip}>
          <Skeleton style={{ height: CARD_IMAGE_HEIGHT }} />
          <View style={styles.body}>
            <Skeleton style={styles.lineTitle} />
            <Skeleton style={styles.lineMeta} />
          </View>
        </View>
      </View>
    </View>
  );
}

/** First-launch placeholder for the whole list while breeds download. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <View accessibilityLabel="Loading breeds" accessible>
      <View style={styles.header}>
        <Skeleton style={styles.lineHeader} />
        <Skeleton style={styles.lineCount} />
      </View>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.row}>
          <SkeletonCard column={0} />
          <SkeletonCard column={1} />
        </View>
      ))}
    </View>
  );
}

export const GroupHeader = memo(function GroupHeader({
  title,
  count,
}: {
  title: string;
  count: number;
}) {
  const p = useTheme();
  return (
    <View
      style={[styles.header, { backgroundColor: p.bg }]}
      accessibilityRole="header"
    >
      <Text style={[t.h2, { color: p.text }]}>{title}</Text>
      <Text style={[t.meta, { color: p.muted }]}>
        {count} {count === 1 ? 'breed' : 'breeds'}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  cell: { paddingBottom: GRID_GAP },
  card: { borderRadius: radius.lg },
  clip: { borderRadius: radius.lg, overflow: 'hidden' },
  pill: { position: 'absolute', top: 8, right: 8 },
  flex: { flex: 1 },
  row: { flexDirection: 'row' },
  lineTitle: { height: 14, width: '78%', borderRadius: 7, marginTop: 3, marginBottom: 6 },
  lineMeta: { height: 10, width: '55%', borderRadius: 5, marginBottom: 2 },
  lineHeader: { height: 18, width: 150, borderRadius: 9 },
  lineCount: { height: 12, width: 60, borderRadius: 6 },
  body: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 1 },
  header: {
    paddingHorizontal: GRID_PADDING + 2,
    paddingTop: 10,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
});

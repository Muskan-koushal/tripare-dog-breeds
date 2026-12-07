import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Tag, TraitScale } from '../../components/ui';
import { capitalize } from '../../helper/derive';
import type { Breed, ScoreTrait } from '../../models/breed';
import { fonts, radius, type as t, useTheme } from '../../theme';

const GROUPS: { title: string; traits: { key: ScoreTrait; label: string }[] }[] = [
  {
    title: 'With people & pets',
    traits: [
      { key: 'good_with_children', label: 'Good with children' },
      { key: 'good_with_dogs', label: 'Good with dogs' },
      { key: 'good_with_strangers', label: 'Good with strangers' },
    ],
  },
  {
    title: 'Energy & training',
    traits: [
      { key: 'energy', label: 'Energy' },
      { key: 'trainability', label: 'Trainability' },
      { key: 'barking', label: 'Barking' },
      { key: 'apartment_friendly', label: 'Apartment friendly' },
    ],
  },
  {
    title: 'Care',
    traits: [
      { key: 'grooming', label: 'Grooming' },
      { key: 'shedding', label: 'Shedding' },
      { key: 'drooling', label: 'Drooling' },
    ],
  },
];

/** 120 min/day is treated as a full bar; the API's highest values sit around there. */
const EXERCISE_FULL = 120;

function exerciseLabel(min: number): string {
  if (min >= 90) {
    return 'very high';
  }
  if (min >= 60) {
    return 'high';
  }
  if (min >= 30) {
    return 'moderate';
  }
  return 'low';
}

export function TraitsTab({ breed }: { breed: Breed }) {
  const p = useTheme();
  const traits = breed.traits;
  if (!traits) {
    return (
      <Text style={[t.body, { color: p.muted }]}>
        Trait scores aren't available for this breed yet.
      </Text>
    );
  }
  const ex = traits.exerciseMinutes;
  return (
    <View style={styles.wrap}>
      {traits.temperament.length ? (
        <View style={styles.tags}>
          {traits.temperament.map(m => (
            <Tag key={m} label={capitalize(m)} />
          ))}
        </View>
      ) : null}

      {ex !== null ? (
        <View
          style={[styles.exercise, { backgroundColor: p.accentSoft }]}
          accessible
          accessibilityLabel={`Daily exercise: ${ex} minutes, ${exerciseLabel(ex)}`}>
          <Text style={[styles.exNum, { color: p.accentText }]}>
            {ex}
            <Text style={t.bodyStrong}> min</Text>
          </Text>
          <View style={styles.flex}>
            <Text style={[t.label, { color: p.accentText }]}>
              Daily exercise · {exerciseLabel(ex)}
            </Text>
            <View style={[styles.exTrack, { backgroundColor: p.track }]}>
              <View
                style={[
                  styles.exFill,
                  { backgroundColor: p.accent, width: `${Math.min(100, (ex / EXERCISE_FULL) * 100)}%` },
                ]}
              />
            </View>
          </View>
        </View>
      ) : null}

      {GROUPS.map(g => (
        <View key={g.title} style={styles.group}>
          <Text style={[t.h2, { color: p.text }]} accessibilityRole="header">
            {g.title}
          </Text>
          {g.traits.map(tr => (
            <TraitScale key={tr.key} label={tr.label} value={traits.scores[tr.key]} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 6 },
  wrap: { gap: 18 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  exercise: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  exNum: { fontFamily: fonts.semibold, fontSize: 24 },
  exTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  exFill: { height: 8, borderRadius: 4 },
  group: { gap: 8 },
});

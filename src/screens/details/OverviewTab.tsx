import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Tag } from '../../components/ui';
import { capitalize, formatRange } from '../../helper/derive';
import type { Breed } from '../../models/breed';
import { radius, type as t, useTheme } from '../../theme';

function StatCard({ label, lines }: { label: string; lines: string[] }) {
  const p = useTheme();
  return (
    <View style={[styles.card, styles.half, { backgroundColor: p.bg }]}>
      <Text style={[t.label, { color: p.muted }]}>{label}</Text>
      {lines.map(l => (
        <Text key={l} style={[t.bodyStrong, { color: p.text }]}>
          {l}
        </Text>
      ))}
    </View>
  );
}

export function OverviewTab({ breed }: { breed: Breed }) {
  const p = useTheme();
  const [expanded, setExpanded] = useState(false);
  const coat = breed.coat
    ? [breed.coat.length, breed.coat.type].filter(Boolean).map(s => capitalize(String(s))).join(' · ')
    : null;
  const origin = [breed.origin.country, breed.origin.era ? `${breed.origin.era} era` : null].filter(Boolean).join(' · ');

  return (
    <View style={styles.wrap}>
      {breed.description ? (
        <View>
          <Text
            style={[t.body, { color: p.text }]}
            numberOfLines={expanded ? undefined : 3}>
            {breed.description}
          </Text>
          <Text
            style={[t.bodyStrong, styles.more, { color: p.accentText }]}
            accessibilityRole="button"
            onPress={() => setExpanded(e => !e)}>
            {expanded ? 'Show less' : 'Read more'}
          </Text>
        </View>
      ) : null}

      <View style={styles.grid}>
        <StatCard
          label="Hypoallergenic"
          lines={[breed.hypoallergenic ? 'Yes' : 'No']}
        />
        <StatCard label="Coat" lines={[coat || 'Unknown']} />
        <StatCard
          label="Weight"
          lines={[
            `Male ${formatRange(breed.maleWeight, 'kg')}`,
            `Female ${formatRange(breed.femaleWeight, 'kg')}`,
          ]}
        />
        <StatCard
          label="Height"
          lines={[
            `Male ${formatRange(breed.maleHeight, 'cm')}`,
            `Female ${formatRange(breed.femaleHeight, 'cm')}`,
          ]}
        />
      </View>

      <View style={[styles.card, { backgroundColor: p.bg }]}>
        <Text style={[t.label, { color: p.muted }]}>Origin</Text>
        <Text style={[t.bodyStrong, { color: p.text }]}>{origin || 'Unknown'}</Text>
        {breed.origin.region ? (
          <Text style={[t.meta, { color: p.muted }]}>{breed.origin.region}</Text>
        ) : null}
      </View>

      <View style={styles.block}>
        <Text style={[t.h2, { color: p.text }]} accessibilityRole="header">
          Other names
        </Text>
        {breed.otherNames.length ? (
          <View style={styles.wrapRow}>
            {breed.otherNames.map(n => (
              <Tag key={n} label={n} />
            ))}
          </View>
        ) : (
          <Text style={[t.meta, { color: p.muted }]}>None listed</Text>
        )}
      </View>

      <View style={styles.block}>
        <Text style={[t.h2, { color: p.text }]} accessibilityRole="header">
          Recognised by
        </Text>
        {breed.recognizedBy.length ? (
          <View style={styles.wrapRow}>
            {breed.recognizedBy.map(c => (
              <Tag key={c} label={c} />
            ))}
          </View>
        ) : (
          <Text style={[t.meta, { color: p.muted }]}>No kennel clubs listed</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  more: { paddingVertical: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 12, gap: 4 },
  half: { flexBasis: '47%', flexGrow: 1 },
  block: { gap: 8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});

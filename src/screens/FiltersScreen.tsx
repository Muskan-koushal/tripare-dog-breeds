import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip, PrimaryButton, RoundIconButton } from '../components/ui';
import { capitalize, shortGroupName } from '../helper/derive';
import { COAT_FILTERS, SIZE_BANDS } from '../models/breed';
import type { ScreenProps } from '../navigation/types';
import {
  breedSelectors,
  selectOrderedGroups,
  matchesFilters,
  selectFilters,
} from '../redux/selectors';
import { filtersActions } from '../redux/slices';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { SIZE_THRESHOLDS_KG } from '../config';
import { radius, type as t, useTheme } from '../theme';

type TraitKey = 'minKids' | 'minDogs' | 'minStrangers';
const TRAITS: { key: TraitKey; label: string }[] = [
  { key: 'minKids', label: 'Good with kids' },
  { key: 'minDogs', label: 'Good with dogs' },
  { key: 'minStrangers', label: 'Good with strangers' },
];

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  const p = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={[t.h2, { color: p.text }]} accessibilityRole="header">
          {title}
        </Text>
        {hint ? <Text style={[t.label, { color: p.muted }]}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function FiltersScreen({ navigation }: ScreenProps<'Filters'>) {
  const p = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const f = useAppSelector(selectFilters);
  const groups = useAppSelector(selectOrderedGroups);
  const breeds = useAppSelector(breedSelectors.selectAll);

  const q = f.query.trim().toLowerCase();
  const resultCount = useMemo(
    () => breeds.filter(b => matchesFilters(b, f, q)).length,
    [breeds, f, q],
  );
  const hypoCount = useMemo(() => breeds.filter(b => b.hypoallergenic).length, [breeds]);

  return (
    <View style={[styles.flex, { backgroundColor: p.bg, paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <RoundIconButton icon="close" label="Close filters" onPress={() => navigation.goBack()} />
        <Text style={[t.title, { color: p.text }]} accessibilityRole="header">
          Filters
        </Text>
        <Pressable
          onPress={() => dispatch(filtersActions.resetFilters())}
          accessibilityRole="button"
          hitSlop={10}>
          <Text style={[t.bodyStrong, { color: p.accentText }]}>Reset all</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Section
          title="Breed group"
          hint={f.groupIds.length ? `${f.groupIds.length} selected` : undefined}>
          <View style={styles.wrap}>
            {groups.map(g => (
              <Chip
                key={g.id}
                label={shortGroupName(g.name)}
                accessibilityLabel={g.name}
                selected={f.groupIds.includes(g.id)}
                onPress={() => dispatch(filtersActions.toggleGroup(g.id))}
              />
            ))}
          </View>
        </Section>

        <Section
          title="Size"
          hint={`avg. weight <${SIZE_THRESHOLDS_KG.small} · ${SIZE_THRESHOLDS_KG.small}–${SIZE_THRESHOLDS_KG.medium} · ${SIZE_THRESHOLDS_KG.medium}–${SIZE_THRESHOLDS_KG.large} · ${SIZE_THRESHOLDS_KG.large}+ kg`}>
          <View style={styles.wrap}>
            {SIZE_BANDS.map(s => (
              <Chip
                key={s}
                label={capitalize(s)}
                selected={f.sizes.includes(s)}
                onPress={() => dispatch(filtersActions.toggleSize(s))}
              />
            ))}
          </View>
        </Section>

        <Section title="Coat" hint="length, or wire type">
          <View style={styles.wrap}>
            {COAT_FILTERS.map(c => (
              <Chip
                key={c}
                label={capitalize(c)}
                accessibilityLabel={`${capitalize(c)} coat`}
                selected={f.coats.includes(c)}
                onPress={() => dispatch(filtersActions.toggleCoat(c))}
              />
            ))}
          </View>
        </Section>

        <View style={[styles.switchRow, { backgroundColor: p.card, borderColor: p.border }]}>
          <View style={styles.flex}>
            <Text style={[t.bodyStrong, { color: p.text }]}>Hypoallergenic only</Text>
            <Text style={[t.meta, { color: p.muted }]}>
              {hypoCount} of {breeds.length} breeds
            </Text>
          </View>
          <Switch
            value={f.hypoallergenicOnly}
            onValueChange={v => {
              dispatch(filtersActions.setHypoallergenicOnly(v));
            }}
            trackColor={{ true: p.accent, false: p.track }}
            thumbColor="#FFFFFF"
            accessibilityLabel="Hypoallergenic only"
          />
        </View>

        <Section title="Trait minimums" hint="tap again to clear">
          {TRAITS.map(tr => {
            const cur = f[tr.key];
            return (
              <View
                key={tr.key}
                style={[styles.traitRow, { backgroundColor: p.card, borderColor: p.border }]}>
                <Text style={[t.bodyStrong, styles.flex, { color: p.text }]}>{tr.label}</Text>
                <View style={styles.steps} accessibilityRole="radiogroup" accessibilityLabel={tr.label}>
                  {[1, 2, 3, 4, 5].map(n => {
                    const selected = n === cur;
                    const inRange = cur > 0 && n > cur;
                    return (
                      <Pressable
                        key={n}
                        onPress={() =>
                          dispatch(filtersActions.setTraitMin({ key: tr.key, value: selected ? 0 : n }))
                        }
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`${tr.label}: at least ${n}`}
                        style={[
                          styles.step,
                          {
                            backgroundColor: selected ? p.primary : inRange ? p.accentSoft : p.chip,
                          },
                        ]}>
                        <Text
                          style={[
                            t.label,
                            { color: selected ? p.onPrimary : inRange ? p.accentText : p.text },
                          ]}>
                          {n}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </Section>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16, borderTopColor: p.border }]}>
        <PrimaryButton
          label={resultCount === 0 ? 'No breeds match' : `Show ${resultCount} ${resultCount === 1 ? 'breed' : 'breeds'}`}
          onPress={() => navigation.goBack()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  content: { padding: 20, gap: 22 },
  section: { gap: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  traitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
  },
  steps: { flexDirection: 'row', gap: 4 },
  step: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});

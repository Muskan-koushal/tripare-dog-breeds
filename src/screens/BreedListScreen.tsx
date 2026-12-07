import {
  FlashList,
  type FlashListRef,
  type ListRenderItemInfo,
} from '@shopify/flash-list';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BreedCard, GroupHeader, ListSkeleton, useCardWidth } from '../components/BreedRow';
import { Icon } from '../components/Icon';
import { Chip, PrimaryButton, RoundIconButton } from '../components/ui';
import { config } from '../config';
import { shortGroupName } from '../helper/derive';
import { useDebounce } from '../hooks';
import type { ScreenProps } from '../navigation/types';
import {
  breedSelectors,
  makeSelectListItems,
  selectActiveFilterCount,
  selectFilters,
  selectOrderedGroups,
  selectSync,
  type ListItem,
} from '../redux/selectors';
import { filtersActions, syncBreeds } from '../redux/slices';
import { useAppDispatch, useAppSelector } from '../redux/store';
import { fonts, radius, type as t, useTheme } from '../theme';

// Stable references: FlashList re-measures when these change identity.
const keyExtractor = (item: ListItem) => item.key;
const getItemType = (item: ListItem) => item.type;
const overrideItemLayout = (layout: { span?: number }, item: ListItem) => {
  if (item.type === 'header') {
    layout.span = 2;
  }
};

function aliasMatch(name: string, otherNames: string[], q: string): string | null {
  if (!q || name.toLowerCase().includes(q)) {
    return null;
  }
  return otherNames.find(n => n.toLowerCase().includes(q)) ?? null;
}

export function BreedListScreen({ navigation }: ScreenProps<'BreedList'>) {
  const p = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const cardWidth = useCardWidth();

  const filters = useAppSelector(selectFilters);
  const sync = useAppSelector(selectSync);
  const groups = useAppSelector(selectOrderedGroups);
  const totalBreeds = useAppSelector(breedSelectors.selectTotal);
  const activeCount = useAppSelector(selectActiveFilterCount);

  // The input updates the store instantly; filtering waits for typing to pause.
  const query = useDebounce(filters.query, config.searchDebounceMs);
  const q = query.trim().toLowerCase();
  const selectListItems = useMemo(makeSelectListItems, []);
  const { items, stickyHeaderIndices, total, groupCount } = useAppSelector(s =>
    selectListItems(s, query),
  );

  // New results start at the top; otherwise the first match can hide under a sticky header.
  const listRef = useRef<FlashListRef<ListItem>>(null);
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [
    query,
    filters.groupIds,
    filters.sizes,
    filters.coats,
    filters.hypoallergenicOnly,
    filters.minKids,
    filters.minDogs,
    filters.minStrangers,
  ]);

  const openBreed = useCallback(
    (id: string, name: string) => navigation.navigate('BreedDetails', { id, name }),
    [navigation],
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<ListItem>) =>
      item.type === 'header' ? (
        <GroupHeader title={item.title} count={item.count} />
      ) : (
        <BreedCard
          breed={item.breed}
          width={cardWidth}
          column={item.column}
          matchedAlias={aliasMatch(item.breed.name, item.breed.otherNames, q)}
          onPress={openBreed}
        />
      ),
    [openBreed, q, cardWidth],
  );

  // Spinner only for a sync the user asked for: background syncs stay silent.
  const [pulling, setPulling] = useState(false);
  const onRefresh = useCallback(() => {
    setPulling(true);
    dispatch(syncBreeds({ force: true })).finally(() => setPulling(false));
  }, [dispatch]);

  const clearAll = useCallback(() => {
    dispatch(filtersActions.setQuery(''));
    dispatch(filtersActions.resetFilters());
  }, [dispatch]);

  const listPadding = useMemo(() => ({ paddingBottom: insets.bottom + 16 }), [insets.bottom]);
  const selectedSingleGroup = filters.groupIds.length === 1 ? filters.groupIds[0] : null;
  const showResultCount = q.length > 0 || activeCount > 0;

  return (
    <View style={[styles.flex, { backgroundColor: p.bg }]}>
      <StatusBar barStyle={p.scheme === 'dark' ? 'light-content' : 'dark-content'} />
      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
        <View style={styles.searchRow}>
          <View style={[styles.search, { backgroundColor: p.card, borderColor: p.border }]}>
            <Icon name="search" size={19} color={p.muted} strokeWidth={2} />
            <TextInput
              value={filters.query}
              onChangeText={v => dispatch(filtersActions.setQuery(v))}
              placeholder="Search breeds or other names"
              placeholderTextColor={p.muted}
              style={[styles.input, { color: p.text }]}
              accessibilityLabel="Search breeds"
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
            />
            {filters.query ? (
              <Pressable
                onPress={() => dispatch(filtersActions.setQuery(''))}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={10}>
                <Icon name="close" size={18} color={p.muted} />
              </Pressable>
            ) : null}
          </View>
          <RoundIconButton
            icon="sliders"
            label="Filters"
            badge={activeCount}
            size={48}
            onPress={() => navigation.navigate('Filters')}
          />
        </View>

        {showResultCount ? (
          <View style={styles.statusRow}>
            <Text
              style={[t.bodyStrong, styles.flexShrink, { color: p.muted }]}
              accessibilityLiveRegion="polite">
              {total} {total === 1 ? 'result' : 'results'} in {groupCount}{' '}
              {groupCount === 1 ? 'group' : 'groups'}
            </Text>
            <Pressable
              onPress={clearAll}
              accessibilityRole="button"
              hitSlop={6}
              style={[styles.redPill, { backgroundColor: p.accent }]}>
              <Text style={[t.pill, { color: p.onAccent }]}>Clear all</Text>
            </Pressable>
          </View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          style={styles.chipScroll}>
          <Chip
            label="All"
            selected={filters.groupIds.length === 0}
            onPress={() => dispatch(filtersActions.setOnlyGroup(null))}
          />
          {groups.map(g => (
            <Chip
              key={g.id}
              label={shortGroupName(g.name)}
              accessibilityLabel={g.name}
              selected={selectedSingleGroup === g.id}
              onPress={() => dispatch(filtersActions.setOnlyGroup(g.id))}
            />
          ))}
        </ScrollView>
      </View>

      {!sync.hydrated || (totalBreeds === 0 && sync.status === 'syncing') ? (
        <ListSkeleton rows={4} />
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Icon name="paw" color={p.accent} size={36} />
          <Text style={[t.h2, { color: p.text }]}>
            {totalBreeds === 0 ? 'No breeds saved yet' : 'No breeds match'}
          </Text>
          <Text style={[t.body, styles.centerText, { color: p.muted }]}>
            {totalBreeds === 0
              ? 'Connect to the internet to download all breeds.'
              : 'Try fewer filters or a different name.'}
          </Text>
          <PrimaryButton
            label={totalBreeds === 0 ? 'Try again' : 'Clear search & filters'}
            onPress={totalBreeds === 0 ? onRefresh : clearAll}
            style={styles.emptyBtn}
          />
        </View>
      ) : (
        <FlashList
          ref={listRef}
          data={items}
          renderItem={renderItem}
          numColumns={2}
          overrideItemLayout={overrideItemLayout}
          keyExtractor={keyExtractor}
          getItemType={getItemType}
          stickyHeaderIndices={stickyHeaderIndices}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={listPadding}
          refreshControl={
            <RefreshControl
              refreshing={pulling}
              onRefresh={onRefresh}
              tintColor={p.accent}
              colors={[p.accent]}
              progressBackgroundColor={p.card}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  top: { paddingHorizontal: 20, gap: 12, paddingBottom: 4 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  search: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 14, paddingVertical: 0 },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 32,
  },
  redPill: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6 },
  chipScroll: { marginHorizontal: -20, flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 20 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 32 },
  centerText: { textAlign: 'center' },
  emptyBtn: { alignSelf: 'stretch', marginTop: 10 },
});

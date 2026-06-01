import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Backlink } from '../components/Backlink';
import { EnergyTagModal } from '../components/EnergyTagModal';
import { TrackCard } from '../components/TrackCard';
import { useApp } from '../store/AppStore';
import { colors, radius } from '../theme';
import { Track } from '../types';

export function ResultsScreen() {
  const {
    filters,
    goToFilters,
    visibleTracks,
    loading,
    loadingMore,
    error,
    nextPage,
    prevPage,
    hasNextPage,
    pageIndex,
    matchedCount,
    unknownCount,
    noResults,
    setTrackEnergy,
  } = useApp();
  const [selected, setSelected] = useState<Track | null>(null);

  const summary = [
    filters.genre ?? 'Any genre',
    `${filters.targetBpm ?? '–'}±${filters.bpmTolerance} BPM`,
    filters.targetEnergy != null ? `E ${filters.targetEnergy}±${filters.energyTolerance}` : 'E any',
    filters.sortBy === 'bpmClosest' ? 'Closest BPM' : 'Popular',
  ].join('  ·  ');

  const showSpinner = loading && visibleTracks.length === 0;
  const showList = !showSpinner && !error && !noResults;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Pressable style={styles.editBtn} onPress={goToFilters} hitSlop={8}>
          <Text style={styles.editBtnText}>‹ Filters</Text>
        </Pressable>
        <Text style={styles.summary} numberOfLines={1}>
          {summary}
        </Text>
      </View>

      {showList ? (
        <Text style={styles.coverage}>
          {matchedCount} match{matchedCount === 1 ? '' : 'es'}
          {unknownCount > 0 ? ` · ${unknownCount} BPM-unknown shown below` : ''}
        </Text>
      ) : null}

      {showSpinner ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.centerText}>Finding tracks & matching BPM…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.centerText}>{error}</Text>
          <Pressable style={styles.retryBtn} onPress={goToFilters}>
            <Text style={styles.retryText}>Edit filters</Text>
          </Pressable>
        </View>
      ) : noResults ? (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>No tracks found</Text>
          <Text style={styles.centerText}>Try a different genre or widen your tolerances.</Text>
          <Pressable style={styles.retryBtn} onPress={goToFilters}>
            <Text style={styles.retryText}>Edit filters</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          style={styles.listFlex}
          data={visibleTracks}
          keyExtractor={(t) => t.spotifyId}
          renderItem={({ item }) => <TrackCard track={item} onPress={setSelected} />}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
        />
      )}

      {showList ? (
        <View style={styles.footer}>
          <View style={styles.pager}>
            <Pressable
              style={[styles.pageBtn, pageIndex === 0 && styles.disabled]}
              onPress={prevPage}
              disabled={pageIndex === 0}
            >
              <Text style={styles.pageBtnText}>‹ Prev</Text>
            </Pressable>
            <Text style={styles.pageLabel}>Page {pageIndex + 1}</Text>
            <Pressable
              style={[styles.nextBtn, (!hasNextPage || loadingMore) && styles.disabled]}
              onPress={nextPage}
              disabled={!hasNextPage || loadingMore}
            >
              {loadingMore ? (
                <ActivityIndicator color="#06210F" />
              ) : (
                <Text style={styles.nextBtnText}>Next 10 ›</Text>
              )}
            </Pressable>
          </View>
          <Backlink />
        </View>
      ) : null}

      <EnergyTagModal
        track={selected}
        onClose={() => setSelected(null)}
        onSave={(energy) => {
          if (selected) setTrackEnergy(selected.spotifyId, energy);
          setSelected(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  editBtn: { backgroundColor: colors.cardAlt, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill },
  editBtnText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  summary: { color: colors.textDim, fontSize: 12, flex: 1 },
  coverage: { color: colors.textFaint, fontSize: 12, paddingHorizontal: 16, paddingBottom: 8 },
  listFlex: { flex: 1 },
  list: { paddingHorizontal: 16, paddingBottom: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  centerText: { color: colors.textDim, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  errorTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  retryBtn: {
    backgroundColor: colors.cardAlt,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radius.md,
    marginTop: 4,
  },
  retryText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  footer: { borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bg },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 12,
  },
  pageBtn: { paddingHorizontal: 16, paddingVertical: 14, borderRadius: radius.md, backgroundColor: colors.cardAlt },
  pageBtnText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  pageLabel: { color: colors.textDim, fontSize: 13 },
  nextBtn: {
    flex: 1,
    maxWidth: 180,
    paddingVertical: 14,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
  },
  nextBtnText: { color: '#06210F', fontSize: 15, fontWeight: '800' },
  disabled: { opacity: 0.4 },
});

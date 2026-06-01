import { useRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Backlink } from '../components/Backlink';
import { GenreChips } from '../components/GenreChips';
import { LabeledSlider } from '../components/LabeledSlider';
import { SegmentedToggle } from '../components/SegmentedToggle';
import { Stepper } from '../components/Stepper';
import { DJ_GENRES, isGetSongBpmConfigured, isSpotifyConfigured } from '../config';
import { useApp } from '../store/AppStore';
import { colors, radius } from '../theme';

export function FiltersScreen() {
  const { filters, setFilters, runSearch, totalDisplayed, goToResults } = useApp();
  const lastEnergy = useRef(filters.targetEnergy ?? 70);
  const energyOn = filters.targetEnergy != null;
  const spotifyReady = isSpotifyConfigured();

  const toggleEnergy = (on: boolean) => {
    if (on) {
      setFilters({ targetEnergy: lastEnergy.current });
    } else {
      if (filters.targetEnergy != null) lastEnergy.current = filters.targetEnergy;
      setFilters({ targetEnergy: null });
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.title}>DJ Beat Matcher</Text>
            <Text style={styles.subtitle}>Pick your filters, find the next track</Text>
          </View>
          {totalDisplayed > 0 ? (
            <Pressable style={styles.resultsBtn} onPress={goToResults} hitSlop={8}>
              <Text style={styles.resultsBtnText}>Results ›</Text>
            </Pressable>
          ) : null}
        </View>

        {!spotifyReady ? (
          <View style={[styles.banner, styles.bannerError]}>
            <Text style={styles.bannerTitle}>Spotify not configured</Text>
            <Text style={styles.bannerText}>
              Set EXPO_PUBLIC_TOKEN_PROXY_URL in .env, then restart with “npx expo start -c”.
              See server/README.md to deploy the token proxy.
            </Text>
          </View>
        ) : !isGetSongBpmConfigured() ? (
          <View style={[styles.banner, styles.bannerWarn]}>
            <Text style={styles.bannerText}>
              No GetSongBPM key set — BPM/key coverage is limited to ReccoBeats. Add
              EXPO_PUBLIC_GETSONGBPM_KEY to enable the fallback.
            </Text>
          </View>
        ) : null}

        <Section title="Genre">
          <GenreChips
            genres={DJ_GENRES}
            selected={filters.genre}
            onSelect={(g) => setFilters({ genre: g })}
          />
        </Section>

        <Section title="Tempo">
          <LabeledSlider
            label="Target BPM"
            value={filters.targetBpm ?? 124}
            min={60}
            max={200}
            step={1}
            unit=" BPM"
            onChange={(v) => setFilters({ targetBpm: Math.round(v) })}
          />
          <Stepper
            label="Tolerance"
            value={filters.bpmTolerance}
            min={1}
            max={30}
            step={1}
            formatValue={(v) => `±${v}`}
            onChange={(v) => setFilters({ bpmTolerance: v })}
          />
        </Section>

        <Section title="Energy">
          <View style={styles.energyHeader}>
            <Text style={styles.energyHeaderText}>Filter by energy</Text>
            <Switch
              value={energyOn}
              onValueChange={toggleEnergy}
              trackColor={{ true: colors.accent, false: colors.border }}
              thumbColor={colors.text}
            />
          </View>
          {energyOn ? (
            <>
              <LabeledSlider
                label="Target energy"
                value={filters.targetEnergy ?? 70}
                min={0}
                max={100}
                step={1}
                onChange={(v) => {
                  lastEnergy.current = Math.round(v);
                  setFilters({ targetEnergy: Math.round(v) });
                }}
              />
              <Stepper
                label="Tolerance"
                value={filters.energyTolerance}
                min={5}
                max={50}
                step={5}
                formatValue={(v) => `±${v}`}
                onChange={(v) => setFilters({ energyTolerance: v })}
              />
            </>
          ) : (
            <Text style={styles.hint}>
              Energy is shown on cards but not filtered. Tap any track to tag it by ear.
            </Text>
          )}
        </Section>

        <Section title="Sort by">
          <SegmentedToggle<'bpmClosest' | 'popularity'>
            options={[
              { label: 'Closest BPM', value: 'bpmClosest' },
              { label: 'Most popular', value: 'popularity' },
            ]}
            value={filters.sortBy}
            onChange={(v) => setFilters({ sortBy: v })}
          />
          {filters.sortBy === 'popularity' ? (
            <Text style={styles.hint}>
              Approximate — Spotify no longer exposes popularity, so this ranks by search relevance.
            </Text>
          ) : null}
        </Section>

        <Pressable
          style={[styles.findBtn, !spotifyReady && styles.findBtnDisabled]}
          onPress={runSearch}
          disabled={!spotifyReady}
        >
          <Text style={styles.findBtnText}>Find tracks</Text>
        </Pressable>

        <Backlink />
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingBottom: 8 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerText: { flex: 1 },
  title: { color: colors.text, fontSize: 26, fontWeight: '800' },
  subtitle: { color: colors.textDim, fontSize: 14, marginTop: 2 },
  resultsBtn: {
    backgroundColor: colors.cardAlt,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  resultsBtnText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  banner: { borderRadius: radius.md, padding: 12, marginTop: 16 },
  bannerError: { backgroundColor: '#3A1719', borderWidth: 1, borderColor: colors.danger },
  bannerWarn: { backgroundColor: '#332912', borderWidth: 1, borderColor: colors.warn },
  bannerTitle: { color: colors.text, fontWeight: '700', fontSize: 14, marginBottom: 4 },
  bannerText: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
  section: { marginTop: 24 },
  sectionTitle: {
    color: colors.textFaint,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  energyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  energyHeaderText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  hint: { color: colors.textFaint, fontSize: 12, marginTop: 8, lineHeight: 17 },
  findBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 32,
  },
  findBtnDisabled: { opacity: 0.4 },
  findBtnText: { color: '#06210F', fontSize: 17, fontWeight: '800' },
});

import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { effectiveEnergy } from '../logic/filterSort';
import { colors, radius } from '../theme';
import { Track } from '../types';

interface Props {
  track: Track;
  onPress: (track: Track) => void;
}

type Tone = 'bpm' | 'key' | 'energy' | 'action' | 'muted';

const TONE_STYLE: Record<Tone, { bg: string; fg: string }> = {
  bpm: { bg: '#143726', fg: colors.accent },
  key: { bg: '#241D40', fg: colors.accent2 },
  energy: { bg: '#3A2E12', fg: colors.warn },
  action: { bg: colors.accent, fg: '#06210F' },
  muted: { bg: colors.cardAlt, fg: colors.textFaint },
};

function Badge({ text, tone }: { text: string; tone: Tone }) {
  const t = TONE_STYLE[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <Text style={[styles.badgeText, { color: t.fg }]}>{text}</Text>
    </View>
  );
}

export function TrackCard({ track, onPress }: Props) {
  const energy = effectiveEnergy(track);
  const bpmText = track.bpm != null ? `${Math.round(track.bpm)} BPM` : 'BPM unknown';
  const energyApprox = track.energyManual == null && track.energyApproximate === true;
  const energyText =
    energy != null
      ? `Energy ${energy}${energyApprox ? '≈' : ''}${track.energyManual != null ? ' ✎' : ''}`
      : 'Set energy';

  return (
    <Pressable style={styles.card} onPress={() => onPress(track)}>
      {track.artworkUrl ? (
        <Image source={{ uri: track.artworkUrl }} style={styles.art} />
      ) : (
        <View style={[styles.art, styles.artPlaceholder]}>
          <Text style={styles.artPlaceholderText}>♪</Text>
        </View>
      )}

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {track.title}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {track.artist}
        </Text>

        <View style={styles.badges}>
          <Badge text={bpmText} tone={track.bpm != null ? 'bpm' : 'muted'} />
          {track.key ? <Badge text={track.key} tone="key" /> : null}
          <Badge text={energyText} tone={energy != null ? 'energy' : 'action'} />
        </View>

        <View style={styles.popRow}>
          <View style={styles.popTrack}>
            <View style={{ flex: Math.max(0, track.popularityProxy), backgroundColor: colors.accent2 }} />
            <View style={{ flex: Math.max(0, 100 - track.popularityProxy) }} />
          </View>
          <Text style={styles.popLabel}>≈ popularity</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: 10,
    marginBottom: 10,
    gap: 12,
  },
  art: { width: 64, height: 64, borderRadius: radius.md, backgroundColor: colors.cardAlt },
  artPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  artPlaceholderText: { color: colors.textFaint, fontSize: 26 },
  body: { flex: 1, justifyContent: 'center' },
  title: { color: colors.text, fontSize: 16, fontWeight: '700' },
  artist: { color: colors.textDim, fontSize: 13, marginTop: 1 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.sm },
  badgeText: { fontSize: 12, fontWeight: '700' },
  popRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  popTrack: {
    flex: 1,
    flexDirection: 'row',
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.cardAlt,
    overflow: 'hidden',
  },
  popLabel: { color: colors.textFaint, fontSize: 11 },
});

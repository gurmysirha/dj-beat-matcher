import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme';

interface Props {
  genres: string[];
  selected: string | null;
  onSelect: (genre: string | null) => void;
}

export function GenreChips({ genres, selected, onSelect }: Props) {
  return (
    <View style={styles.wrap}>
      <Chip label="Any" active={selected === null} onPress={() => onSelect(null)} />
      {genres.map((g) => (
        <Chip
          key={g}
          label={g}
          active={selected === g}
          onPress={() => onSelect(selected === g ? null : g)}
        />
      ))}
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.chip, active && styles.chipActive]} onPress={onPress}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.textDim, fontSize: 14, textTransform: 'capitalize' },
  chipTextActive: { color: '#06210F', fontWeight: '700' },
});

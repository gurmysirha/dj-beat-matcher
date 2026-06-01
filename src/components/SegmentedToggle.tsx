import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme';

interface Option<T extends string> {
  label: string;
  value: T;
}
interface Props<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}

// Function declaration (not an arrow) so the generic <T> doesn't clash with JSX parsing.
export function SegmentedToggle<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.wrap}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            style={[styles.seg, active && styles.segActive]}
            onPress={() => onChange(opt.value)}
          >
            <Text style={[styles.segText, active && styles.segTextActive]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    padding: 4,
  },
  seg: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: radius.sm },
  segActive: { backgroundColor: colors.accent2 },
  segText: { color: colors.textDim, fontSize: 14, fontWeight: '600' },
  segTextActive: { color: '#fff', fontWeight: '700' },
});

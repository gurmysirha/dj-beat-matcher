import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme';

interface Props {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  formatValue?: (v: number) => string;
  onChange: (v: number) => void;
}

export function Stepper({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  formatValue,
  onChange,
}: Props) {
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.controls}>
        <Pressable
          style={[styles.btn, value <= min && styles.btnDisabled]}
          onPress={() => onChange(clamp(value - step))}
          disabled={value <= min}
          hitSlop={6}
        >
          <Text style={styles.btnText}>−</Text>
        </Pressable>
        <Text style={styles.value}>{formatValue ? formatValue(value) : String(value)}</Text>
        <Pressable
          style={[styles.btn, value >= max && styles.btnDisabled]}
          onPress={() => onChange(clamp(value + step))}
          disabled={value >= max}
          hitSlop={6}
        >
          <Text style={styles.btnText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  label: { color: colors.textDim, fontSize: 14 },
  controls: { flexDirection: 'row', alignItems: 'center' },
  btn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: colors.text, fontSize: 20, fontWeight: '700', lineHeight: 22 },
  value: { color: colors.text, fontSize: 15, fontWeight: '700', minWidth: 54, textAlign: 'center' },
});

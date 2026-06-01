import Slider from '@react-native-community/slider';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  valueLabel?: string; // overrides the default `${value}${unit}` display
  onChange: (v: number) => void;
}

export function LabeledSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  valueLabel,
  onChange,
}: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{valueLabel ?? `${value}${unit}`}</Text>
      </View>
      <Slider
        minimumValue={min}
        maximumValue={max}
        step={step}
        value={value}
        onValueChange={onChange}
        minimumTrackTintColor={colors.accent}
        maximumTrackTintColor={colors.border}
        thumbTintColor={colors.text}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  value: { color: colors.accent, fontSize: 15, fontWeight: '700' },
});

import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

// Attribution footer. The GetSongBPM backlink is MANDATORY per their API terms
// (https://getsongbpm.com/api) — removing it can get the API key suspended.
export function Backlink() {
  return (
    <View style={styles.wrap}>
      <Text style={styles.dim}>Tempo & key from </Text>
      <Pressable onPress={() => Linking.openURL('https://getsongbpm.com')} hitSlop={8}>
        <Text style={styles.link}>GetSongBPM.com</Text>
      </Pressable>
      <Text style={styles.dim}> · audio features by </Text>
      <Pressable onPress={() => Linking.openURL('https://reccobeats.com')} hitSlop={8}>
        <Text style={styles.link}>ReccoBeats</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  dim: { color: colors.textFaint, fontSize: 12 },
  link: { color: colors.accent, fontSize: 12, fontWeight: '600' },
});

import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { effectiveEnergy } from '../logic/filterSort';
import { colors, radius } from '../theme';
import { Track } from '../types';
import { LabeledSlider } from './LabeledSlider';

interface Props {
  track: Track | null; // non-null → modal visible
  onClose: () => void;
  onSave: (energy: number) => void;
}

export function EnergyTagModal({ track, onClose, onSave }: Props) {
  const [value, setValue] = useState(70);

  useEffect(() => {
    if (track) setValue(Math.round(effectiveEnergy(track) ?? 70));
  }, [track]);

  return (
    <Modal visible={track != null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        {/* Inner Pressable captures taps so they don't dismiss via the backdrop. */}
        <Pressable style={styles.sheet} onPress={() => {}}>
          {track ? (
            <>
              <Text style={styles.title} numberOfLines={1}>
                {track.title}
              </Text>
              <Text style={styles.artist} numberOfLines={1}>
                {track.artist}
              </Text>
              <Text style={styles.hint}>
                Energy is approximate — trust your ear. Set it here to override the data.
              </Text>
              <LabeledSlider
                label="Energy"
                value={value}
                min={0}
                max={100}
                step={1}
                onChange={(v) => setValue(Math.round(v))}
              />
              <View style={styles.actions}>
                <Pressable style={[styles.btn, styles.btnGhost]} onPress={onClose}>
                  <Text style={styles.btnGhostText}>Cancel</Text>
                </Pressable>
                <Pressable style={[styles.btn, styles.btnPrimary]} onPress={() => onSave(value)}>
                  <Text style={styles.btnPrimaryText}>Save energy</Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: 20,
    paddingBottom: 32,
  },
  title: { color: colors.text, fontSize: 18, fontWeight: '700' },
  artist: { color: colors.textDim, fontSize: 14, marginTop: 2 },
  hint: { color: colors.textFaint, fontSize: 13, marginTop: 12, marginBottom: 8, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  btn: { flex: 1, paddingVertical: 14, borderRadius: radius.md, alignItems: 'center' },
  btnGhost: { backgroundColor: colors.cardAlt },
  btnGhostText: { color: colors.textDim, fontSize: 15, fontWeight: '600' },
  btnPrimary: { backgroundColor: colors.accent },
  btnPrimaryText: { color: '#06210F', fontSize: 15, fontWeight: '700' },
});

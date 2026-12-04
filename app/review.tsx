/**
 * Review screen: everything you swiped left, as a grid.
 *
 * Tap a photo to rescue it (it becomes "keep"). "Delete all" hands the whole
 * batch to iOS in one call, so you see one system prompt instead of one per
 * photo. Batching is also why swipes don't delete immediately: a mis-swipe
 * costs nothing until you're here.
 */
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatBytes, plural } from '@/core/format';
import { selectTrash } from '@/core/session';
import { useSession, type DeleteResult } from '@/state/SessionProvider';
import { Button } from '@/ui/Button';
import { Message } from '@/ui/Message';
import { colors, radius, space, type } from '@/ui/theme';

const COLUMNS = 3;
const GAP = 3;

export default function ReviewScreen() {
  const { state, dispatch, commitDelete } = useSession();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DeleteResult | null>(null);
  const [cancelled, setCancelled] = useState(false);

  const trash = selectTrash(state);
  const tile = (width - space.lg * 2 - GAP * (COLUMNS - 1)) / COLUMNS;

  async function onDeleteAll() {
    setBusy(true);
    setCancelled(false);
    const outcome = await commitDelete();
    setBusy(false);
    if (outcome) setResult(outcome);
    else setCancelled(true);
  }

  if (result) {
    const sizeNote = result.unknownSizes > 0 ? ` (${plural(result.unknownSizes, 'iCloud photo')} not measured)` : '';
    return (
      <SafeAreaView style={styles.screen} edges={['bottom']}>
        <Message
          title={`Freed ${formatBytes(result.bytes)}`}
          body={`Deleted ${plural(result.deleted, 'photo')}${sizeNote}. They're in Recently Deleted for 30 days if you change your mind.`}
        >
          <Button label="Keep swiping" variant="primary" onPress={() => router.back()} />
        </Message>
      </SafeAreaView>
    );
  }

  if (trash.length === 0) {
    return (
      <SafeAreaView style={styles.screen} edges={['bottom']}>
        <Message title="Nothing to delete" body="Swipe left on a photo to add it here.">
          <Button label="Back to swiping" variant="primary" onPress={() => router.back()} />
        </Message>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Text style={[type.caption, styles.hint]}>
        {plural(trash.length, 'photo')} · tap one to keep it
      </Text>
      <FlatList
        data={trash}
        keyExtractor={(p) => p.id}
        numColumns={COLUMNS}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={{ gap: GAP }}
        ItemSeparatorComponent={() => <View style={{ height: GAP }} />}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Keep this photo"
            onPress={() => dispatch({ type: 'RESTORE', id: item.id })}
            style={({ pressed }) => [{ width: tile, height: tile, opacity: pressed ? 0.6 : 1 }]}
          >
            <Image source={{ uri: item.uri }} style={styles.thumb} contentFit="cover" recyclingKey={item.id} />
            <View style={styles.restore}>
              <Ionicons name="arrow-undo" size={14} color={colors.text} />
            </View>
            {item.kind === 'video' && (
              <Ionicons name="play" size={14} color={colors.text} style={styles.video} />
            )}
          </Pressable>
        )}
      />
      <View style={styles.footer}>
        {cancelled && <Text style={[type.caption, styles.center]}>Nothing was deleted.</Text>}
        <Button
          label={busy ? 'Deleting…' : `Delete ${plural(trash.length, 'photo')}`}
          variant="danger"
          busy={busy}
          onPress={() => void onDeleteAll()}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hint: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  grid: { paddingHorizontal: space.lg, paddingBottom: space.lg },
  thumb: { flex: 1, borderRadius: 4, backgroundColor: colors.surface },
  restore: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  video: { position: 'absolute', left: 6, bottom: 6 },
  footer: { padding: space.lg, gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  center: { textAlign: 'center' },
});

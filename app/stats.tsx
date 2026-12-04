/**
 * Lifetime totals. Every number comes straight from `state.stats`, which the
 * reducer keeps up to date; this screen only formats them.
 */
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatBytes } from '@/core/format';
import { useSession } from '@/state/SessionProvider';
import { colors, radius, space, type } from '@/ui/theme';

export default function StatsScreen() {
  const { state } = useSession();
  const { reviewed, kept, deleted, bytesFreed } = state.stats;
  const pending = Object.keys(state.trash).length;
  // Share of reviewed photos that ended up deleted, ignoring ones still in trash.
  const decided = kept + deleted;
  const deleteRate = decided > 0 ? Math.round((deleted / decided) * 100) : 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <View style={styles.hero}>
        <Text style={type.caption}>Storage freed</Text>
        <Text style={styles.heroNumber}>{formatBytes(bytesFreed)}</Text>
      </View>
      <View style={styles.grid}>
        <Tile label="Reviewed" value={reviewed.toLocaleString()} />
        <Tile label="Kept" value={kept.toLocaleString()} color={colors.keep} />
        <Tile label="Deleted" value={deleted.toLocaleString()} color={colors.delete} />
        <Tile label="Waiting in trash" value={pending.toLocaleString()} />
      </View>
      <Text style={[type.caption, styles.note]}>
        {decided > 0
          ? `You delete about ${deleteRate}% of what you review.`
          : 'Start swiping to see your numbers here.'}
      </Text>
    </ScrollView>
  );
}

function Tile({ label, value, color = colors.text }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.tile}>
      <Text style={type.caption}>{label}</Text>
      <Text style={[type.number, { color, fontSize: 26 }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.lg },
  hero: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space.xl, gap: space.xs },
  heroNumber: { ...type.number, fontSize: 44 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: space.lg,
    gap: space.xs,
  },
  note: { textAlign: 'center' },
});

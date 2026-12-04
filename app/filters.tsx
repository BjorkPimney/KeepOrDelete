/**
 * "What should we clean?" Pick a slice of the library to swipe through.
 * Also links to Stats and holds the "show kept photos again" reset.
 */
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { filterLabel, monthLabel, recentMonths, sameFilter } from '@/core/filters';
import type { Filter } from '@/core/types';
import { useSession } from '@/state/SessionProvider';
import { colors, radius, space, type } from '@/ui/theme';

const QUICK: Filter[] = [{ kind: 'all' }, { kind: 'screenshots' }, { kind: 'videos' }];
const MONTHS_SHOWN = 24;

export default function FiltersScreen() {
  const { state, setFilter, dispatch } = useSession();
  const router = useRouter();

  function choose(filter: Filter) {
    if (!sameFilter(filter, state.filter)) setFilter(filter);
    router.back();
  }

  function confirmResetKept() {
    Alert.alert(
      'Show kept photos again?',
      'Photos you swiped right on will come back into the deck. Your trash stays as it is.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Show again', onPress: () => dispatch({ type: 'RESET_KEPT' }) },
      ],
    );
  }

  const months = recentMonths(Date.now(), MONTHS_SHOWN);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Section title="Quick">
        {QUICK.map((f) => (
          <Row key={f.kind} label={filterLabel(f)} selected={sameFilter(f, state.filter)} onPress={() => choose(f)} />
        ))}
      </Section>

      <Section title="By month">
        {months.map((m) => {
          const f: Filter = { kind: 'month', month: m };
          return <Row key={m} label={monthLabel(m)} selected={sameFilter(f, state.filter)} onPress={() => choose(f)} />;
        })}
      </Section>

      <Section title="More">
        <Row label="Stats" icon="stats-chart-outline" onPress={() => router.push('/stats')} />
        <Row label="Show kept photos again" icon="refresh" onPress={confirmResetKept} />
      </Section>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.group}>{children}</View>
    </View>
  );
}

function Row(props: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: props.selected }}
      onPress={props.onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {props.icon && <Ionicons name={props.icon} size={18} color={colors.textSecondary} />}
      <Text style={[type.body, styles.rowLabel]}>{props.label}</Text>
      {props.selected && <Ionicons name="checkmark" size={20} color={colors.keep} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.xl },
  section: { gap: space.sm },
  sectionTitle: { ...type.caption, textTransform: 'uppercase', letterSpacing: 0.5, paddingHorizontal: space.sm },
  group: { backgroundColor: colors.surface, borderRadius: radius.md, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  rowLabel: { flex: 1 },
  pressed: { backgroundColor: colors.surfaceRaised },
});

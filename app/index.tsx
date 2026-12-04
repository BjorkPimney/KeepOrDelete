/**
 * The swipe screen.
 *
 * Header: Undo on the left, the current filter in the middle (tap to change),
 * the trash count on the right (tap to review). Gestures do everything else.
 */
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { filterLabel } from '@/core/filters';
import { selectCanUndo, selectQueue } from '@/core/session';
import type { Decision } from '@/core/types';
import { MediaLibrary } from '@/media/library';
import { useSession } from '@/state/SessionProvider';
import { Button } from '@/ui/Button';
import { Message } from '@/ui/Message';
import { SwipeDeck } from '@/ui/SwipeDeck';
import { colors, space, type } from '@/ui/theme';

export default function SwipeScreen() {
  const { state, dispatch, hydrated, permission, requestPermission, loading, loadError, retryLoad } =
    useSession();
  const router = useRouter();

  const queue = selectQueue(state);
  const trashCount = Object.keys(state.trash).length;
  const canUndo = selectCanUndo(state);

  // useCallback keeps the same function between renders, so the deck isn't
  // handed a "new" prop on every swipe.
  const onDecide = useCallback(
    (id: string, decision: Decision) => dispatch({ type: 'DECIDE', id, decision }),
    [dispatch],
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <IconButton
          name="arrow-undo"
          label="Undo last swipe"
          onPress={() => dispatch({ type: 'UNDO' })}
          dimmed={!canUndo}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change what to clean"
          onPress={() => router.push('/filters')}
          style={styles.filter}
        >
          <Text style={type.title}>{filterLabel(state.filter)}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Review ${trashCount} photos marked for deletion`}
          onPress={() => router.push('/review')}
          style={styles.trash}
          hitSlop={12}
        >
          <Ionicons name="trash-outline" size={20} color={trashCount ? colors.delete : colors.textMuted} />
          <Text style={[styles.trashCount, { color: trashCount ? colors.delete : colors.textMuted }]}>
            {trashCount}
          </Text>
        </Pressable>
      </View>

      <LimitedAccessBanner permission={permission} />

      <View style={styles.body}>
        <Body
          permission={permission}
          requestPermission={requestPermission}
          ready={hydrated}
          queueLength={queue.length}
          loading={loading}
          loadError={loadError}
          exhausted={state.exhausted}
          trashCount={trashCount}
          onRetry={retryLoad}
          onResetKept={() => dispatch({ type: 'RESET_KEPT' })}
        >
          <SwipeDeck queue={queue} onDecide={onDecide} />
        </Body>
      </View>

      <View style={styles.hints}>
        <Text style={type.caption}>← delete</Text>
        <Text style={type.caption}>keep →</Text>
      </View>
    </SafeAreaView>
  );
}

/** Picks what goes in the middle of the screen: a prompt, a spinner, or the deck. */
function Body(props: {
  permission: MediaLibrary.PermissionResponse | null;
  requestPermission: () => Promise<MediaLibrary.PermissionResponse>;
  ready: boolean;
  queueLength: number;
  loading: boolean;
  loadError: string | null;
  exhausted: boolean;
  trashCount: number;
  onRetry: () => void;
  onResetKept: () => void;
  children: ReactNode;
}) {
  const { permission } = props;
  const router = useRouter();

  if (!permission || !props.ready) return <Spinner />;

  if (!permission.granted) {
    return permission.canAskAgain ? (
      <Message
        title="Start cleaning"
        body="KeepOrDelete needs access to your photos. Nothing leaves your phone, and nothing is deleted until you confirm."
      >
        <Button label="Allow photo access" variant="primary" onPress={() => void props.requestPermission()} />
      </Message>
    ) : (
      <Message title="Photo access is off" body="Turn it on in Settings to start swiping.">
        <Button label="Open Settings" variant="primary" onPress={() => void Linking.openSettings()} />
      </Message>
    );
  }

  if (props.queueLength > 0) return <>{props.children}</>;

  if (props.loadError) {
    return (
      <Message title="Couldn’t load photos" body={props.loadError}>
        <Button label="Try again" variant="primary" onPress={props.onRetry} />
      </Message>
    );
  }

  if (props.loading || !props.exhausted) return <Spinner />;

  return (
    <Message title="All caught up" body="You’ve been through everything in this view.">
      {props.trashCount > 0 && (
        <Button label={`Review ${props.trashCount} to delete`} variant="primary" onPress={() => router.push('/review')} />
      )}
      <Button label="Clean something else" onPress={() => router.push('/filters')} />
      <Button label="Show kept photos again" onPress={props.onResetKept} />
    </Message>
  );
}

function LimitedAccessBanner({ permission }: { permission: MediaLibrary.PermissionResponse | null }) {
  if (permission?.accessPrivileges !== 'limited') return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => void MediaLibrary.presentPermissionsPickerAsync()}
      style={styles.banner}
    >
      <Text style={type.caption}>Showing only the photos you selected. </Text>
      <Text style={[type.caption, { color: colors.text }]}>Choose more</Text>
    </Pressable>
  );
}

function IconButton(props: {
  name: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  dimmed?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: props.dimmed }}
      onPress={props.dimmed ? undefined : props.onPress}
      hitSlop={12}
      style={styles.icon}
    >
      <Ionicons name={props.name} size={22} color={props.dimmed ? colors.textMuted : colors.text} />
    </Pressable>
  );
}

function Spinner() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.textSecondary} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  icon: { width: 56, height: 40, justifyContent: 'center' },
  filter: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  trash: { width: 56, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space.xs },
  trashCount: { fontSize: 16, fontWeight: '600' },
  banner: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: space.sm,
    marginHorizontal: space.lg,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  body: { flex: 1, paddingHorizontal: space.lg, paddingTop: space.md },
  hints: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.xxl,
    paddingVertical: space.md,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

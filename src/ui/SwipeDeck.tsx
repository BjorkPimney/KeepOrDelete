/**
 * The stacked deck: the top card follows your finger; the next card waits
 * underneath, slightly smaller.
 *
 * How the drag works:
 *   - Reanimated "shared values" (x, y) live on the UI thread, so the card
 *     follows your finger at full frame rate even if JavaScript is busy.
 *   - usePanGesture (Gesture Handler 3) runs its callbacks on the UI thread
 *     too; with Reanimated installed they become worklets automatically.
 *     Worklets can't call React code directly, so when a swipe commits we
 *     hop back to the JS thread with scheduleOnRN(onDecide, ...).
 *   - The card flies off first, *then* we record the decision. Recording it
 *     removes the card from the queue, so doing it earlier would make the
 *     card vanish mid-animation.
 *
 * Each top card is rendered with key={photo.id}, so a new card gets fresh
 * shared values starting at 0 instead of inheriting the old card's position.
 */
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Decision, Photo } from '@/core/types';
import { PhotoCard } from './PhotoCard';
import { colors, radius, swipe, type } from './theme';

interface Props {
  /** Undecided photos in order; only the first two are drawn. */
  queue: Photo[];
  onDecide: (id: string, decision: Decision) => void;
}

export function SwipeDeck({ queue, onDecide }: Props) {
  const [top, next] = queue;
  return (
    <View style={styles.deck}>
      {next && (
        <View style={[StyleSheet.absoluteFill, styles.under]} pointerEvents="none">
          <PhotoCard photo={next} />
        </View>
      )}
      {top && <TopCard key={top.id} photo={top} onDecide={onDecide} />}
    </View>
  );
}

const SPRING = { damping: 18, stiffness: 220 };

function TopCard({ photo, onDecide }: { photo: Photo; onDecide: Props['onDecide'] }) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  // Once a swipe commits, ignore further touches on this card.
  const done = useSharedValue(false);

  const commitDistance = width * swipe.commitFraction;
  const photoId = photo.id;

  const pan = usePanGesture({
    onUpdate: (e) => {
      if (done.value) return;
      x.value = e.translationX;
      y.value = e.translationY;
    },
    onDeactivate: (e) => {
      if (done.value) return;
      const flicked = Math.abs(e.velocityX) > swipe.commitVelocity;
      const far = Math.abs(e.translationX) > commitDistance;
      // A flick only counts in the direction you're already dragging, so a
      // drag right that ends with a small jerk left doesn't delete.
      const sameDirection = Math.sign(e.velocityX) === Math.sign(e.translationX);
      if (!e.canceled && (far || (flicked && sameDirection))) {
        done.value = true;
        const dir = Math.sign(e.translationX) || Math.sign(e.velocityX);
        const decision: Decision = dir > 0 ? 'keep' : 'delete';
        x.value = withTiming(dir * width * 1.5, { duration: swipe.flyOutMs }, (finished) => {
          if (finished) scheduleOnRN(onDecide, photoId, decision);
        });
        y.value = withTiming(e.translationY + e.velocityY * 0.1, { duration: swipe.flyOutMs });
      } else {
        // Not far enough (or the touch was interrupted): spring back.
        x.value = withSpring(0, SPRING);
        y.value = withSpring(0, SPRING);
      }
    },
  });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      {
        rotate: `${interpolate(
          x.value,
          [-commitDistance, 0, commitDistance],
          [-swipe.maxRotate, 0, swipe.maxRotate],
        )}deg`,
      },
    ],
  }));

  // The colored edge and stamp fade in as you drag toward a side.
  const keepStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [0, commitDistance], [0, 1], Extrapolation.CLAMP),
  }));
  const deleteStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-commitDistance, 0], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[StyleSheet.absoluteFill, cardStyle]}>
        <PhotoCard photo={photo} />
        <Animated.View
          pointerEvents="none"
          style={[styles.edge, { borderColor: colors.keep }, keepStyle]}
        />
        <Animated.View
          pointerEvents="none"
          style={[styles.edge, { borderColor: colors.delete }, deleteStyle]}
        />
        <Animated.Text style={[styles.stamp, styles.stampKeep, keepStyle]}>KEEP</Animated.Text>
        <Animated.Text style={[styles.stamp, styles.stampDelete, deleteStyle]}>DELETE</Animated.Text>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  deck: { flex: 1 },
  under: { transform: [{ scale: 0.95 }, { translateY: 12 }], opacity: 0.6 },
  edge: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 3,
    borderRadius: radius.card,
  },
  stamp: {
    ...type.stamp,
    position: 'absolute',
    top: 28,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 3,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  // Each stamp sits on the side the card is moving away from, tilted like a
  // rubber stamp, so it stays readable while the card leaves the screen.
  stampKeep: {
    left: 24,
    color: colors.keep,
    borderColor: colors.keep,
    transform: [{ rotate: '-12deg' }],
  },
  stampDelete: {
    right: 24,
    color: colors.delete,
    borderColor: colors.delete,
    transform: [{ rotate: '12deg' }],
  },
});

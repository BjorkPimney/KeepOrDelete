/**
 * The visual face of one photo: the image, plus a date line and a video badge.
 * No gesture logic lives here; SwipeDeck wraps this with the drag behavior.
 */
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { formatDate, formatDuration } from '@/core/format';
import type { Photo } from '@/core/types';
import { colors, radius, space, type } from './theme';

export function PhotoCard({ photo }: { photo: Photo }) {
  return (
    <View style={styles.card}>
      <Image
        source={{ uri: photo.uri }}
        style={StyleSheet.absoluteFill}
        // "contain" shows the whole photo; screenshots and panoramas would be
        // cropped badly by "cover", and you can't judge a photo you can't see.
        contentFit="contain"
        transition={120}
        recyclingKey={photo.id}
      />
      <View style={styles.footer} pointerEvents="none">
        <Text style={type.caption}>{formatDate(photo.createdAt)}</Text>
        {photo.subtypes.includes('screenshot') && <Text style={styles.tag}>Screenshot</Text>}
        {photo.kind === 'video' && (
          <Text style={styles.tag}>▶ {formatDuration(photo.duration)}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    backgroundColor: colors.overlay,
  },
  tag: {
    ...type.caption,
    color: colors.text,
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
});

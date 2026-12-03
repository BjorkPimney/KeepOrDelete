/**
 * The only file that talks to the iOS photo library.
 *
 * Wrapping the Expo module here means:
 *   - the rest of the app works with our own `Photo` type, not Expo's Asset,
 *   - if Expo changes its API (SDK 58 introduced a new object-based one), only
 *     this file has to change.
 *
 * We use the `legacy` entry point: it is the stable, function-based API and
 * is available in Expo Go.
 */
import * as MediaLibrary from 'expo-media-library/legacy';
import { File } from 'expo-file-system';
import type { LibraryQuery } from '@/core/filters';
import type { Photo } from '@/core/types';

/** Photos fetched per request. Small pages keep the first card fast. */
export const PAGE_SIZE = 40;

export interface Page {
  photos: Photo[];
  endCursor: string | undefined;
  hasNextPage: boolean;
}

/** Copy the fields we use out of Expo's Asset into our own Photo. */
export function toPhoto(asset: MediaLibrary.Asset): Photo {
  return {
    id: asset.id,
    uri: asset.uri,
    kind: asset.mediaType === 'video' ? 'video' : 'photo',
    width: asset.width,
    height: asset.height,
    createdAt: asset.creationTime,
    duration: asset.duration ?? 0,
    subtypes: (asset.mediaSubtypes ?? []).map(String),
  };
}

/** Fetch one page, newest first. Pass the previous page's endCursor to continue. */
export async function fetchPage(query: LibraryQuery, after?: string): Promise<Page> {
  const result = await MediaLibrary.getAssetsAsync({
    first: PAGE_SIZE,
    after,
    // `false` means descending (newest first). The tuple form is [key, ascending].
    sortBy: [[MediaLibrary.SortBy.creationTime, false]],
    mediaType: query.mediaTypes,
    mediaSubtypes: query.subtypes as MediaLibrary.MediaSubtype[] | undefined,
    createdAfter: query.createdAfter,
    createdBefore: query.createdBefore,
  });
  return {
    photos: result.assets.map(toPhoto),
    endCursor: result.endCursor,
    hasNextPage: result.hasNextPage,
  };
}

/**
 * Best-effort size of each photo in bytes, for the "storage freed" stat.
 *
 * The library doesn't report file size directly, so we ask for the local
 * file path and read its size. Photos that live only in iCloud have no local
 * file; we skip those instead of downloading them. Returns the total of the
 * sizes we could read and how many we couldn't.
 */
export async function measureBytes(ids: string[]): Promise<{ bytes: number; unknown: number }> {
  let bytes = 0;
  let unknown = 0;
  // Run lookups a few at a time: all at once can stall on big libraries,
  // one at a time is needlessly slow.
  const BATCH = 6;
  for (let i = 0; i < ids.length; i += BATCH) {
    const sizes = await Promise.all(ids.slice(i, i + BATCH).map(sizeOf));
    for (const size of sizes) {
      if (size === null) unknown++;
      else bytes += size;
    }
  }
  return { bytes, unknown };
}

async function sizeOf(id: string): Promise<number | null> {
  try {
    const info = await MediaLibrary.getAssetInfoAsync(id, { shouldDownloadFromNetwork: false });
    if (!info.localUri) return null;
    const size = new File(info.localUri).size;
    return typeof size === 'number' && size > 0 ? size : null;
  } catch {
    return null;
  }
}

/**
 * Delete photos from the phone. iOS shows its own "Allow KeepOrDelete to
 * delete N photos?" dialog; this resolves to `false` if the user taps
 * "Don't Allow". Deleted photos go to Recently Deleted for 30 days.
 */
export async function deleteFromLibrary(ids: string[]): Promise<boolean> {
  if (ids.length === 0) return true;
  try {
    return await MediaLibrary.deleteAssetsAsync(ids);
  } catch {
    // iOS throws (rather than returning false) when the user cancels on some
    // versions. Either way, nothing was deleted.
    return false;
  }
}

export { MediaLibrary };

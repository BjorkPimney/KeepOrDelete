/**
 * Core domain types for KeepOrDelete.
 *
 * Everything in src/core is plain TypeScript with no React or Expo imports.
 * That keeps the "brain" of the app testable with Node alone, and keeps the
 * screens thin: they only render state and dispatch actions.
 */

/** The two choices a swipe can make. A union of string literals works like a
 *  Java enum, but it is just a string at runtime, so it serializes for free. */
export type Decision = 'keep' | 'delete';

export type MediaKind = 'photo' | 'video';

/**
 * Our own trimmed-down view of a library item.
 *
 * We copy only the fields we use out of the Expo `Asset` object. That way the
 * rest of the app never depends on the library's shape, and tests can build
 * photos with a one-line object literal.
 */
export interface Photo {
  id: string;
  uri: string;
  kind: MediaKind;
  width: number;
  height: number;
  /** Unix time in milliseconds. */
  createdAt: number;
  /** Seconds; 0 for photos. */
  duration: number;
  /** iOS subtypes such as "screenshot" or "livePhoto". */
  subtypes: string[];
}

/** Which slice of the library the user is cleaning right now. */
export type Filter =
  | { kind: 'all' }
  | { kind: 'screenshots' }
  | { kind: 'videos' }
  /** month is "YYYY-MM", e.g. "2025-07". */
  | { kind: 'month'; month: string };

/** Lifetime totals shown on the Stats screen. */
export interface Stats {
  reviewed: number;
  kept: number;
  deleted: number;
  /** Bytes actually removed from the phone (only counts confirmed deletes). */
  bytesFreed: number;
}

/**
 * The whole session state. The reducer in session.ts is the only code
 * allowed to produce a new one of these.
 */
export interface SessionState {
  /** Photos fetched from the library so far, in display order (newest first). */
  loaded: Photo[];
  /** Fast lookup so the same page never adds a photo twice. */
  loadedIds: Record<string, true>;
  /** Every decision made and not yet finalized, keyed by photo id. */
  decisions: Record<string, Decision>;
  /**
   * Photos marked "delete" keep their full Photo object here, so the Review
   * screen can show thumbnails even after a filter change drops them from
   * `loaded`. Keyed by id.
   */
  trash: Record<string, Photo>;
  /** Undo stack of photo ids, most recent last. Capped at UNDO_LIMIT. */
  history: string[];
  filter: Filter;
  stats: Stats;
  /** True when the library has no more pages for the current filter. */
  exhausted: boolean;
}

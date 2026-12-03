/**
 * Saving and loading progress.
 *
 * AsyncStorage only stores strings, so we turn the state into JSON. Saved
 * data outlives the code that wrote it: an app update might change the
 * shape. So the blob carries a version number, and parsing validates every
 * field and falls back to "nothing saved" instead of crashing on bad data.
 */
import { emptyStats, type SavedSession } from './session';
import type { Decision, Filter, Photo, Stats } from './types';

export const STORAGE_KEY = 'keepordelete/session';
export const SCHEMA_VERSION = 1;

export function serialize(saved: SavedSession): string {
  return JSON.stringify({ v: SCHEMA_VERSION, ...saved });
}

// Type guards: functions returning `x is T` tell TypeScript that, after the
// check passes, `x` really is a T. They replace unchecked casts like `as T`.
function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function isCount(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x) && x >= 0;
}

function isPhoto(x: unknown): x is Photo {
  return (
    isObject(x) &&
    typeof x.id === 'string' &&
    typeof x.uri === 'string' &&
    (x.kind === 'photo' || x.kind === 'video') &&
    typeof x.width === 'number' &&
    typeof x.height === 'number' &&
    typeof x.createdAt === 'number' &&
    typeof x.duration === 'number' &&
    Array.isArray(x.subtypes) &&
    x.subtypes.every((s) => typeof s === 'string')
  );
}

function parseFilter(x: unknown): Filter {
  if (isObject(x)) {
    if (x.kind === 'all' || x.kind === 'screenshots' || x.kind === 'videos') {
      return { kind: x.kind };
    }
    if (x.kind === 'month' && typeof x.month === 'string' && /^\d{4}-\d{2}$/.test(x.month)) {
      return { kind: 'month', month: x.month };
    }
  }
  return { kind: 'all' };
}

function parseStats(x: unknown): Stats {
  if (!isObject(x)) return { ...emptyStats };
  return {
    reviewed: isCount(x.reviewed) ? x.reviewed : 0,
    kept: isCount(x.kept) ? x.kept : 0,
    deleted: isCount(x.deleted) ? x.deleted : 0,
    bytesFreed: isCount(x.bytesFreed) ? x.bytesFreed : 0,
  };
}

/** Returns null when there is nothing usable to restore. */
export function parseSaved(json: string | null): SavedSession | null {
  if (!json) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObject(raw) || raw.v !== SCHEMA_VERSION) return null;

  // Drop individual bad entries rather than throwing the whole save away.
  const decisions: Record<string, Decision> = {};
  if (isObject(raw.decisions)) {
    for (const [id, d] of Object.entries(raw.decisions)) {
      if (d === 'keep' || d === 'delete') decisions[id] = d;
    }
  }

  const trash: Record<string, Photo> = {};
  if (isObject(raw.trash)) {
    for (const [id, p] of Object.entries(raw.trash)) {
      // Only keep trash entries that still have a matching "delete" decision.
      if (isPhoto(p) && p.id === id && decisions[id] === 'delete') trash[id] = p;
    }
  }
  // A "delete" decision without its trash entry can't be shown on Review,
  // so drop it; the photo will simply come back into the swipe queue.
  for (const [id, d] of Object.entries(decisions)) {
    if (d === 'delete' && !trash[id]) delete decisions[id];
  }

  return { decisions, trash, stats: parseStats(raw.stats), filter: parseFilter(raw.filter) };
}

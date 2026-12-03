/**
 * Turning a Filter into a photo-library query.
 *
 * The screen works with the friendly `Filter` type; the media layer needs
 * concrete query options. Keeping the translation here (pure, no Expo
 * imports) lets us test month boundaries and labels without a phone.
 */
import type { Filter, MediaKind } from './types';

export interface LibraryQuery {
  mediaTypes: MediaKind[];
  /** iOS-only subtype filter, e.g. ["screenshot"]. */
  subtypes?: string[];
  /** Inclusive lower bound, Unix ms. */
  createdAfter?: number;
  /** Exclusive upper bound, Unix ms. */
  createdBefore?: number;
}

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** "2025-07" -> [start of July, start of August] in local time. */
export function monthRange(month: string): [number, number] {
  const m = MONTH_RE.exec(month);
  if (!m) throw new Error(`Bad month "${month}", expected YYYY-MM`);
  const year = Number(m[1]);
  const monthIndex = Number(m[2]) - 1; // JS months are 0-based, unlike the string
  // new Date(year, 12, 1) correctly rolls over to January of next year.
  return [new Date(year, monthIndex, 1).getTime(), new Date(year, monthIndex + 1, 1).getTime()];
}

export function filterToQuery(filter: Filter): LibraryQuery {
  switch (filter.kind) {
    case 'all':
      return { mediaTypes: ['photo', 'video'] };
    case 'screenshots':
      return { mediaTypes: ['photo'], subtypes: ['screenshot'] };
    case 'videos':
      return { mediaTypes: ['video'] };
    case 'month': {
      const [createdAfter, createdBefore] = monthRange(filter.month);
      return { mediaTypes: ['photo', 'video'], createdAfter, createdBefore };
    }
  }
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function monthLabel(month: string): string {
  const m = MONTH_RE.exec(month);
  if (!m) return month;
  return `${MONTH_NAMES[Number(m[2]) - 1]} ${m[1]}`;
}

export function filterLabel(filter: Filter): string {
  switch (filter.kind) {
    case 'all':
      return 'Everything';
    case 'screenshots':
      return 'Screenshots';
    case 'videos':
      return 'Videos';
    case 'month':
      return monthLabel(filter.month);
  }
}

/** "YYYY-MM" for a timestamp, in local time. */
export function monthKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * The last `count` months, newest first, ending with the month of `now`.
 * Used to build the month picker.
 */
export function recentMonths(now: number, count: number): string[] {
  const d = new Date(now);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(monthKey(new Date(d.getFullYear(), d.getMonth() - i, 1).getTime()));
  }
  return out;
}

export function sameFilter(a: Filter, b: Filter): boolean {
  if (a.kind !== b.kind) return false;
  return a.kind !== 'month' || a.month === (b as { month: string }).month;
}

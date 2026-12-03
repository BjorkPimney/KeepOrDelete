/**
 * The session reducer: every change to app state goes through here.
 *
 * A reducer is a pure function `(state, action) => newState`. It never
 * mutates the old state and never talks to the phone, so:
 *   - React can tell something changed by comparing object references, and
 *   - every rule (undo, trash, stats) is unit-tested without a device.
 *
 * Side effects (reading the photo library, the iOS delete prompt, saving to
 * storage) live in src/media and src/state and only *dispatch* actions here.
 */
import type { Decision, Filter, Photo, SessionState, Stats } from './types';

/** How many swipes Undo can walk back. Older history is dropped. */
export const UNDO_LIMIT = 50;

/** Load another page when fewer than this many undecided photos remain. */
export const PREFETCH_THRESHOLD = 8;

export type Action =
  /** A page of photos arrived from the library. */
  | { type: 'PAGE_LOADED'; photos: Photo[]; hasNextPage: boolean }
  /** The user swiped (or tapped a button) on a photo. */
  | { type: 'DECIDE'; id: string; decision: Decision }
  /** Walk back the most recent decision. */
  | { type: 'UNDO' }
  /** Pull a photo back out of the trash on the Review screen (it becomes "keep"). */
  | { type: 'RESTORE'; id: string }
  /** iOS confirmed the delete; these ids are gone from the phone. */
  | { type: 'DELETE_COMMITTED'; ids: string[]; bytesFreed: number }
  /** Switch what part of the library we're cleaning. Clears loaded pages. */
  | { type: 'SET_FILTER'; filter: Filter }
  /** Forget all "keep" decisions so those photos show up again. */
  | { type: 'RESET_KEPT' }
  /** Restore saved progress on app launch. */
  | { type: 'HYDRATE'; saved: SavedSession };

/** The part of the state worth saving between launches. */
export interface SavedSession {
  decisions: Record<string, Decision>;
  trash: Record<string, Photo>;
  stats: Stats;
  filter: Filter;
}

export const emptyStats: Stats = { reviewed: 0, kept: 0, deleted: 0, bytesFreed: 0 };

export function initialState(): SessionState {
  return {
    loaded: [],
    loadedIds: {},
    decisions: {},
    trash: {},
    history: [],
    filter: { kind: 'all' },
    stats: { ...emptyStats },
    exhausted: false,
  };
}

/**
 * Returns a copy of `record` without `key`. Object rest syntax
 * (`const { [key]: _, ...rest } = record`) does the same thing, but a named
 * helper reads better at the call sites below.
 */
function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  const copy = { ...record };
  delete copy[key];
  return copy;
}

export function sessionReducer(state: SessionState, action: Action): SessionState {
  switch (action.type) {
    case 'PAGE_LOADED': {
      // Skip anything we already have: paging can overlap when the library
      // changes underneath us (a new screenshot arrives mid-session).
      const fresh = action.photos.filter((p) => !state.loadedIds[p.id]);
      const loadedIds = { ...state.loadedIds };
      for (const p of fresh) loadedIds[p.id] = true;
      return {
        ...state,
        loaded: [...state.loaded, ...fresh],
        loadedIds,
        exhausted: !action.hasNextPage,
      };
    }

    case 'DECIDE': {
      // Deciding twice on the same photo is a no-op. This guards against a
      // fast double-swipe firing two actions for one card.
      if (state.decisions[action.id]) return state;
      const photo = state.loaded.find((p) => p.id === action.id);
      if (!photo) return state;

      const history = [...state.history, action.id].slice(-UNDO_LIMIT);
      const isKeep = action.decision === 'keep';
      return {
        ...state,
        decisions: { ...state.decisions, [action.id]: action.decision },
        trash: isKeep ? state.trash : { ...state.trash, [action.id]: photo },
        history,
        stats: {
          ...state.stats,
          reviewed: state.stats.reviewed + 1,
          kept: state.stats.kept + (isKeep ? 1 : 0),
        },
      };
    }

    case 'UNDO': {
      // The undo stack works like the Stack you built in Data Structures:
      // look at the top, then pop it.
      const id = state.history[state.history.length - 1];
      if (id === undefined) return state;
      const decision = state.decisions[id];
      const history = state.history.slice(0, -1);
      // The decision may already be gone (e.g. it was deleted for real).
      // Then there is nothing to undo for this entry; just drop it.
      if (!decision) return { ...state, history };

      // Removing the decision is enough to put the photo back in the queue:
      // the queue is *derived* from `loaded` minus decided ids (see selectQueue),
      // and since `loaded` keeps original order, the photo lands back in front.
      return {
        ...state,
        decisions: without(state.decisions, id),
        trash: decision === 'delete' ? without(state.trash, id) : state.trash,
        history,
        stats: {
          ...state.stats,
          reviewed: Math.max(0, state.stats.reviewed - 1),
          kept: Math.max(0, state.stats.kept - (decision === 'keep' ? 1 : 0)),
        },
      };
    }

    case 'RESTORE': {
      if (state.decisions[action.id] !== 'delete') return state;
      return {
        ...state,
        decisions: { ...state.decisions, [action.id]: 'keep' },
        trash: without(state.trash, action.id),
        // Remove it from undo history too; otherwise Undo would later
        // "un-keep" a photo the user deliberately rescued.
        history: state.history.filter((h) => h !== action.id),
        stats: { ...state.stats, kept: state.stats.kept + 1 },
      };
    }

    case 'DELETE_COMMITTED': {
      const gone = new Set(action.ids);
      const decisions = { ...state.decisions };
      const trash = { ...state.trash };
      const loadedIds = { ...state.loadedIds };
      for (const id of gone) {
        delete decisions[id];
        delete trash[id];
        delete loadedIds[id];
      }
      return {
        ...state,
        decisions,
        trash,
        loadedIds,
        loaded: state.loaded.filter((p) => !gone.has(p.id)),
        history: state.history.filter((id) => !gone.has(id)),
        stats: {
          ...state.stats,
          deleted: state.stats.deleted + gone.size,
          bytesFreed: state.stats.bytesFreed + Math.max(0, action.bytesFreed),
        },
      };
    }

    case 'SET_FILTER': {
      // Decisions, trash and stats survive a filter change; only the loaded
      // pages are dropped, because they belong to the old filter's query.
      return {
        ...state,
        filter: action.filter,
        loaded: [],
        loadedIds: {},
        history: [],
        exhausted: false,
      };
    }

    case 'RESET_KEPT': {
      const decisions: Record<string, Decision> = {};
      for (const [id, d] of Object.entries(state.decisions)) {
        if (d === 'delete') decisions[id] = d;
      }
      return {
        ...state,
        decisions,
        history: state.history.filter((id) => decisions[id] !== undefined),
      };
    }

    case 'HYDRATE': {
      return {
        ...state,
        decisions: action.saved.decisions,
        trash: action.saved.trash,
        stats: action.saved.stats,
        filter: action.saved.filter,
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Selectors: small functions that compute views of the state. Screens call
// these instead of re-implementing the logic, so there is one source of truth.
// ---------------------------------------------------------------------------

/** Photos still waiting for a decision, in display order. */
export function selectQueue(state: SessionState): Photo[] {
  return state.loaded.filter((p) => state.decisions[p.id] === undefined);
}

/** Trash contents, newest first, for the Review screen. */
export function selectTrash(state: SessionState): Photo[] {
  return Object.values(state.trash).sort((a, b) => b.createdAt - a.createdAt);
}

/** Should the feed fetch another page right now? */
export function selectNeedsMore(state: SessionState): boolean {
  return !state.exhausted && selectQueue(state).length < PREFETCH_THRESHOLD;
}

export function selectCanUndo(state: SessionState): boolean {
  return state.history.some((id) => state.decisions[id] !== undefined);
}

export function toSaved(state: SessionState): SavedSession {
  return {
    decisions: state.decisions,
    trash: state.trash,
    stats: state.stats,
    filter: state.filter,
  };
}

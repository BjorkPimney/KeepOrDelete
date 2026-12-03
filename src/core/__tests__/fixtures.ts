/** Helpers that build fake photos and states for tests. */
import { initialState, sessionReducer, type Action } from '../session';
import type { Photo, SessionState } from '../types';

/** A fake photo. Later ids are older, matching the library's newest-first order. */
export function photo(n: number, overrides: Partial<Photo> = {}): Photo {
  return {
    id: `p${n}`,
    uri: `ph://p${n}`,
    kind: 'photo',
    width: 3024,
    height: 4032,
    createdAt: 1_750_000_000_000 - n * 60_000,
    duration: 0,
    subtypes: [],
    ...overrides,
  };
}

export function photos(count: number): Photo[] {
  return Array.from({ length: count }, (_, i) => photo(i + 1));
}

/** Run a list of actions from a starting state, like replaying a session. */
export function run(actions: Action[], start: SessionState = initialState()): SessionState {
  return actions.reduce(sessionReducer, start);
}

/** A state with `count` photos already loaded and more pages available. */
export function loadedState(count: number, hasNextPage = true): SessionState {
  return run([{ type: 'PAGE_LOADED', photos: photos(count), hasNextPage }]);
}

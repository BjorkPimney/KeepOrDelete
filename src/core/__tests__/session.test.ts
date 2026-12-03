import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  UNDO_LIMIT,
  initialState,
  selectCanUndo,
  selectNeedsMore,
  selectQueue,
  selectTrash,
  sessionReducer,
} from '../session';
import { loadedState, photo, photos, run } from './fixtures';

const ids = (list: { id: string }[]) => list.map((p) => p.id);

describe('paging', () => {
  it('appends pages in order and skips duplicates', () => {
    const s = run([
      { type: 'PAGE_LOADED', photos: photos(3), hasNextPage: true },
      { type: 'PAGE_LOADED', photos: [photo(3), photo(4)], hasNextPage: false },
    ]);
    assert.deepEqual(ids(s.loaded), ['p1', 'p2', 'p3', 'p4']);
    assert.equal(s.exhausted, true);
  });

  it('asks for more when the queue runs low, unless the library is exhausted', () => {
    assert.equal(selectNeedsMore(loadedState(3)), true);
    assert.equal(selectNeedsMore(loadedState(20)), false);
    assert.equal(selectNeedsMore(loadedState(3, false)), false);
  });
});

describe('deciding', () => {
  it('keep removes the photo from the queue and counts it', () => {
    const s = sessionReducer(loadedState(3), { type: 'DECIDE', id: 'p1', decision: 'keep' });
    assert.deepEqual(ids(selectQueue(s)), ['p2', 'p3']);
    assert.deepEqual(s.stats, { reviewed: 1, kept: 1, deleted: 0, bytesFreed: 0 });
    assert.deepEqual(selectTrash(s), []);
  });

  it('delete puts the photo in the trash but does not count it as deleted yet', () => {
    const s = sessionReducer(loadedState(3), { type: 'DECIDE', id: 'p2', decision: 'delete' });
    assert.deepEqual(ids(selectTrash(s)), ['p2']);
    assert.equal(s.stats.reviewed, 1);
    assert.equal(s.stats.deleted, 0);
  });

  it('ignores a second decision on the same photo (double swipe)', () => {
    const once = sessionReducer(loadedState(3), { type: 'DECIDE', id: 'p1', decision: 'keep' });
    const twice = sessionReducer(once, { type: 'DECIDE', id: 'p1', decision: 'delete' });
    assert.equal(twice, once);
  });

  it('ignores an id that is not loaded', () => {
    const s = loadedState(2);
    assert.equal(sessionReducer(s, { type: 'DECIDE', id: 'nope', decision: 'keep' }), s);
  });

  it('lists trash newest first regardless of swipe order', () => {
    const s = run(
      [
        { type: 'DECIDE', id: 'p3', decision: 'delete' },
        { type: 'DECIDE', id: 'p1', decision: 'delete' },
      ],
      loadedState(3),
    );
    assert.deepEqual(ids(selectTrash(s)), ['p1', 'p3']);
  });
});

describe('undo', () => {
  it('does nothing on an empty history', () => {
    const s = loadedState(2);
    assert.equal(sessionReducer(s, { type: 'UNDO' }), s);
    assert.equal(selectCanUndo(s), false);
  });

  it('undoing a keep puts the photo back at the front and fixes stats', () => {
    const s = run(
      [{ type: 'DECIDE', id: 'p1', decision: 'keep' }, { type: 'UNDO' }],
      loadedState(3),
    );
    assert.deepEqual(ids(selectQueue(s)), ['p1', 'p2', 'p3']);
    assert.deepEqual(s.stats, { reviewed: 0, kept: 0, deleted: 0, bytesFreed: 0 });
  });

  it('undoing a delete takes it back out of the trash', () => {
    const s = run(
      [
        { type: 'DECIDE', id: 'p1', decision: 'keep' },
        { type: 'DECIDE', id: 'p2', decision: 'delete' },
        { type: 'UNDO' },
      ],
      loadedState(3),
    );
    assert.deepEqual(selectTrash(s), []);
    assert.deepEqual(ids(selectQueue(s)), ['p2', 'p3']);
    assert.equal(s.stats.reviewed, 1);
  });

  it('walks back several steps in reverse order', () => {
    const s = run(
      [
        { type: 'DECIDE', id: 'p1', decision: 'keep' },
        { type: 'DECIDE', id: 'p2', decision: 'delete' },
        { type: 'UNDO' },
        { type: 'UNDO' },
      ],
      loadedState(3),
    );
    assert.deepEqual(ids(selectQueue(s)), ['p1', 'p2', 'p3']);
    assert.equal(s.history.length, 0);
  });

  it(`caps history at ${UNDO_LIMIT}`, () => {
    const n = UNDO_LIMIT + 10;
    const decide = photos(n).map((p) => ({ type: 'DECIDE' as const, id: p.id, decision: 'keep' as const }));
    const s = run(decide, loadedState(n));
    assert.equal(s.history.length, UNDO_LIMIT);
    assert.equal(s.history[0], `p${11}`);
  });
});

describe('review and delete', () => {
  it('restore turns a delete into a keep and removes it from undo history', () => {
    const s = run(
      [{ type: 'DECIDE', id: 'p1', decision: 'delete' }, { type: 'RESTORE', id: 'p1' }],
      loadedState(2),
    );
    assert.equal(s.decisions.p1, 'keep');
    assert.deepEqual(selectTrash(s), []);
    assert.equal(s.stats.kept, 1);
    assert.equal(selectCanUndo(s), false);
  });

  it('restore ignores photos that are not in the trash', () => {
    const s = sessionReducer(loadedState(2), { type: 'DECIDE', id: 'p1', decision: 'keep' });
    assert.equal(sessionReducer(s, { type: 'RESTORE', id: 'p1' }), s);
  });

  it('a committed delete removes everything about those photos and counts bytes', () => {
    const s = run(
      [
        { type: 'DECIDE', id: 'p1', decision: 'delete' },
        { type: 'DECIDE', id: 'p2', decision: 'delete' },
        { type: 'DECIDE', id: 'p3', decision: 'keep' },
        { type: 'DELETE_COMMITTED', ids: ['p1', 'p2'], bytesFreed: 5_000_000 },
      ],
      loadedState(4),
    );
    assert.deepEqual(ids(s.loaded), ['p3', 'p4']);
    assert.deepEqual(selectTrash(s), []);
    assert.equal(s.decisions.p1, undefined);
    assert.deepEqual(s.history, ['p3']);
    assert.deepEqual(s.stats, { reviewed: 3, kept: 1, deleted: 2, bytesFreed: 5_000_000 });
  });
});

describe('filters and resets', () => {
  it('changing the filter clears loaded pages but keeps decisions and trash', () => {
    const s = run(
      [
        { type: 'DECIDE', id: 'p1', decision: 'delete' },
        { type: 'SET_FILTER', filter: { kind: 'videos' } },
      ],
      loadedState(3, false),
    );
    assert.deepEqual(s.loaded, []);
    assert.equal(s.exhausted, false);
    assert.equal(s.decisions.p1, 'delete');
    assert.deepEqual(ids(selectTrash(s)), ['p1']);
  });

  it('reset kept forgets keeps but not the trash', () => {
    const s = run(
      [
        { type: 'DECIDE', id: 'p1', decision: 'keep' },
        { type: 'DECIDE', id: 'p2', decision: 'delete' },
        { type: 'RESET_KEPT' },
      ],
      loadedState(3),
    );
    assert.deepEqual(ids(selectQueue(s)), ['p1', 'p3']);
    assert.deepEqual(s.history, ['p2']);
  });

  it('hydrate restores saved decisions so kept photos stay hidden', () => {
    const saved = {
      decisions: { p1: 'keep' as const },
      trash: {},
      stats: { reviewed: 1, kept: 1, deleted: 0, bytesFreed: 0 },
      filter: { kind: 'all' as const },
    };
    const s = run(
      [{ type: 'HYDRATE', saved }, { type: 'PAGE_LOADED', photos: photos(2), hasNextPage: false }],
      initialState(),
    );
    assert.deepEqual(ids(selectQueue(s)), ['p2']);
  });
});

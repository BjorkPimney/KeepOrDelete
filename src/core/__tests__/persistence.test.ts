import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseSaved, serialize, SCHEMA_VERSION } from '../persistence';
import { toSaved } from '../session';
import { photo, run, loadedState } from './fixtures';

describe('persistence', () => {
  it('round-trips a real session', () => {
    const s = run(
      [
        { type: 'DECIDE', id: 'p1', decision: 'keep' },
        { type: 'DECIDE', id: 'p2', decision: 'delete' },
        { type: 'SET_FILTER', filter: { kind: 'month', month: '2025-07' } },
      ],
      loadedState(3),
    );
    const saved = toSaved(s);
    assert.deepEqual(parseSaved(serialize(saved)), saved);
  });

  it('returns null for missing, broken or old-version data', () => {
    assert.equal(parseSaved(null), null);
    assert.equal(parseSaved('not json {'), null);
    assert.equal(parseSaved('[]'), null);
    assert.equal(parseSaved(JSON.stringify({ v: SCHEMA_VERSION + 1 })), null);
  });

  it('drops bad entries but keeps the good ones', () => {
    const json = JSON.stringify({
      v: SCHEMA_VERSION,
      decisions: { p1: 'keep', p2: 'maybe', p3: 'delete', p4: 'delete' },
      trash: { p3: photo(3), p4: { id: 'p4', uri: 42 } },
      stats: { reviewed: 5, kept: -1, deleted: 'x', bytesFreed: 10 },
      filter: { kind: 'month', month: 'July' },
    });
    const saved = parseSaved(json);
    assert.ok(saved);
    // p2 had an unknown decision; p4 had a broken trash entry, so its
    // delete decision is dropped too and it will reappear in the queue.
    assert.deepEqual(saved.decisions, { p1: 'keep', p3: 'delete' });
    assert.deepEqual(Object.keys(saved.trash), ['p3']);
    assert.deepEqual(saved.stats, { reviewed: 5, kept: 0, deleted: 0, bytesFreed: 10 });
    assert.deepEqual(saved.filter, { kind: 'all' });
  });

  it('rejects a trash entry stored under the wrong id', () => {
    const json = JSON.stringify({
      v: SCHEMA_VERSION,
      decisions: { p9: 'delete' },
      trash: { p9: photo(1) },
    });
    const saved = parseSaved(json);
    assert.ok(saved);
    assert.deepEqual(saved.trash, {});
    assert.deepEqual(saved.decisions, {});
  });
});

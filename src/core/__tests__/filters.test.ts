import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  filterLabel,
  filterToQuery,
  monthKey,
  monthRange,
  recentMonths,
  sameFilter,
} from '../filters';

describe('monthRange', () => {
  it('covers exactly one month in local time', () => {
    const [start, end] = monthRange('2025-07');
    assert.equal(start, new Date(2025, 6, 1).getTime());
    assert.equal(end, new Date(2025, 7, 1).getTime());
  });

  it('rolls December over into the next year', () => {
    const [, end] = monthRange('2025-12');
    assert.equal(end, new Date(2026, 0, 1).getTime());
  });

  it('rejects malformed months', () => {
    assert.throws(() => monthRange('2025-13'));
    assert.throws(() => monthRange('July'));
  });
});

describe('filterToQuery', () => {
  it('maps each filter kind', () => {
    assert.deepEqual(filterToQuery({ kind: 'all' }), { mediaTypes: ['photo', 'video'] });
    assert.deepEqual(filterToQuery({ kind: 'screenshots' }), {
      mediaTypes: ['photo'],
      subtypes: ['screenshot'],
    });
    assert.deepEqual(filterToQuery({ kind: 'videos' }), { mediaTypes: ['video'] });
    const q = filterToQuery({ kind: 'month', month: '2024-02' });
    assert.equal(q.createdAfter, new Date(2024, 1, 1).getTime());
    assert.equal(q.createdBefore, new Date(2024, 2, 1).getTime());
  });
});

describe('labels and months', () => {
  it('labels filters for the header', () => {
    assert.equal(filterLabel({ kind: 'all' }), 'Everything');
    assert.equal(filterLabel({ kind: 'month', month: '2025-07' }), 'July 2025');
  });

  it('lists recent months newest first across a year boundary', () => {
    const now = new Date(2026, 1, 15).getTime(); // Feb 2026
    assert.deepEqual(recentMonths(now, 4), ['2026-02', '2026-01', '2025-12', '2025-11']);
  });

  it('builds month keys and compares filters', () => {
    assert.equal(monthKey(new Date(2025, 0, 31).getTime()), '2025-01');
    assert.equal(sameFilter({ kind: 'month', month: '2025-01' }, { kind: 'month', month: '2025-01' }), true);
    assert.equal(sameFilter({ kind: 'month', month: '2025-01' }, { kind: 'month', month: '2025-02' }), false);
    assert.equal(sameFilter({ kind: 'all' }, { kind: 'videos' }), false);
  });
});

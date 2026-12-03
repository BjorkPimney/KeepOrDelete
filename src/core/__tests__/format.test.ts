import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatBytes, formatDate, formatDuration, plural } from '../format';

describe('formatBytes', () => {
  it('handles zero, negatives and NaN', () => {
    assert.equal(formatBytes(0), '0 B');
    assert.equal(formatBytes(-5), '0 B');
    assert.equal(formatBytes(Number.NaN), '0 B');
  });

  it('uses one decimal under 10 and none above', () => {
    assert.equal(formatBytes(999), '999 B');
    assert.equal(formatBytes(1500), '1.5 KB');
    assert.equal(formatBytes(4_200_000), '4.2 MB');
    assert.equal(formatBytes(42_000_000), '42 MB');
    assert.equal(formatBytes(3_100_000_000), '3.1 GB');
  });
});

describe('formatDuration', () => {
  it('formats minutes and hours', () => {
    assert.equal(formatDuration(0), '0:00');
    assert.equal(formatDuration(75), '1:15');
    assert.equal(formatDuration(3725), '1:02:05');
  });
});

describe('formatDate and plural', () => {
  it('formats a local date', () => {
    assert.equal(formatDate(new Date(2025, 6, 4, 12).getTime()), 'Jul 4, 2025');
  });

  it('pluralizes', () => {
    assert.equal(plural(1, 'photo'), '1 photo');
    assert.equal(plural(0, 'photo'), '0 photos');
  });
});

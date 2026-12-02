import { describe, it, expect } from 'vitest';
import { mergeZionSnapshots, parseSyncEndpoint } from '../src/lib/localSyncMerge';

describe('localSyncMerge', () => {
  it('merges habits and checkins from Windows and Android without losing data', () => {
    const windowsSnap = {
      version: '1.1.4',
      habits: [
        { id: 'h1', name: 'Deep Work', created_at: '2026-01-01T00:00:00Z' },
      ],
      checkins: [
        { habit_id: 'h1', date: '2026-12-01', completed: true, value: 1 },
      ],
      streak_shields: { available: 2, totalEarned: 3, shieldDates: ['2026-11-28'] },
    };

    const androidSnap = {
      version: '1.1.4',
      habits: [
        { id: 'h1', name: 'Deep Work', created_at: '2026-01-01T00:00:00Z' },
        { id: 'h2', name: 'Morning Run', created_at: '2026-12-02T06:00:00Z' },
      ],
      checkins: [
        { habit_id: 'h1', date: '2026-12-01', completed: false, value: 0 },
        { habit_id: 'h2', date: '2026-12-02', completed: true, value: 1 },
      ],
      streak_shields: { available: 1, totalEarned: 4, shieldDates: ['2026-11-29'] },
    };

    const { merged, stats } = mergeZionSnapshots(windowsSnap, androidSnap);

    expect(stats.habitsTotal).toBe(2);
    expect(stats.habitsAdded).toBe(1);
    expect(stats.checkinsTotal).toBe(2);
    expect(stats.checkinsAdded).toBe(1);

    const h1Day1 = merged.checkins?.find((c) => c.habit_id === 'h1' && c.date === '2026-12-01');
    expect(h1Day1?.completed).toBe(true);
    expect(merged.streak_shields?.totalEarned).toBe(4);
    expect(merged.streak_shields?.shieldDates).toEqual(['2026-11-28', '2026-11-29']);
  });

  it('parses zion:// sync code and plain IP:port formats', () => {
    expect(parseSyncEndpoint('zion://192.168.1.42:47821?pin=482910')).toEqual({
      baseUrl: 'http://192.168.1.42:47821',
      pin: '482910',
    });

    expect(parseSyncEndpoint('192.168.1.42', '123456')).toEqual({
      baseUrl: 'http://192.168.1.42:47821',
      pin: '123456',
    });
  });
});

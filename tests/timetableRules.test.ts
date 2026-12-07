import { describe, it, expect } from 'vitest';
import {
  evaluateActiveTimetableRules,
  countMissedBlocks,
  rescheduleMissedBlocks,
} from '../src/lib/timetableRules';
import type { TimetableBlock, TimetableSchedule } from '../src/lib/types';

const makeBlock = (
  id: string,
  title: string,
  startTime: string,
  endTime: string,
  category: TimetableBlock['category'],
  sortOrder: number
): TimetableBlock => ({
  id,
  scheduleId: 's1',
  title,
  startTime,
  endTime,
  category,
  color: '#6366f1',
  soundAlert: true,
  sortOrder,
});

describe('timetableRules', () => {
  it('evaluates caffeine cutoff, wind-down, phone lock, and Sunday half-block rules', () => {
    const schedule: TimetableSchedule = {
      id: 's1',
      title: 'Daily',
      description: '',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      isActive: true,
      blocks: [
        makeBlock('b1', 'Programming 1', '14:30', '16:30', 'cs', 0),
        makeBlock('b2', 'Sleep', '22:00', '06:00', 'sleep', 1),
      ],
      createdAt: '',
      updatedAt: '',
    };

    // Sunday 21:20 (inside wind-down 45m before 22:00 sleep)
    const sundayNight = new Date('2026-12-06T21:20:00');
    const alerts = evaluateActiveTimetableRules({
      schedule,
      now: sundayNight,
      sundayHalfMode: true,
      currentBlock: schedule.blocks[0],
    });

    const ids = alerts.map((a) => a.id);
    expect(ids).toContain('sunday-half');
    expect(ids).toContain('phone-lock');
    expect(ids).toContain('wind-down-screens');

    // Afternoon 15:00 triggers caffeine cutoff
    const afternoon = new Date('2026-12-07T15:00:00');
    const pmAlerts = evaluateActiveTimetableRules({
      schedule,
      now: afternoon,
      sundayHalfMode: false,
    });
    expect(pmAlerts.map((a) => a.id)).toContain('caffeine-cutoff');
  });

  it('counts and auto-reschedules missed daytime blocks without violating sleep time', () => {
    const blocks: TimetableBlock[] = [
      makeBlock('b1', 'Exercise', '06:30', '07:15', 'health', 0),
      makeBlock('b2', 'Programming 1', '08:00', '10:00', 'cs', 1),
      makeBlock('b3', 'Sleep', '22:00', '06:00', 'sleep', 2),
    ];
    const executions = { '2026-12-07_b1': true };
    const nowMinutes = 11 * 60 + 2; // 11:02 AM (b2 missed!)

    expect(countMissedBlocks(blocks, executions, '2026-12-07', nowMinutes)).toBe(1);

    const { updatedBlocks, shiftedCount } = rescheduleMissedBlocks({
      blocks,
      executions,
      dateStr: '2026-12-07',
      nowMinutes,
    });

    expect(shiftedCount).toBe(1);
    const shiftedB2 = updatedBlocks.find((b) => b.id === 'b2')!;
    expect(shiftedB2.startTime).toBe('11:05');
    expect(shiftedB2.endTime).toBe('13:05');
    // Sleep block remains untouched
    expect(updatedBlocks.find((b) => b.id === 'b3')?.startTime).toBe('22:00');
  });
});

import type { TimetableBlock, TimetableSchedule } from './types';
import { calculateBlockDurationMinutes } from './timetableParser';

export interface ActiveRuleAlert {
  id: string;
  title: string;
  detail: string;
  tone: 'amber' | 'violet' | 'indigo' | 'emerald';
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Evaluates active real-time timetable rules for the current moment:
 * - Sunday Half-Block Recovery Mode
 * - Caffeine Cutoff Guard (after 2:00 PM)
 * - Screen-Off Wind-Down Alert (45 min before sleep block)
 * - Deep Work Phone-Lock Reminder (during cs / english blocks)
 */
export function evaluateActiveTimetableRules(params: {
  schedule: TimetableSchedule | null;
  now: Date;
  sundayHalfMode: boolean;
  currentBlock?: TimetableBlock | null;
}): ActiveRuleAlert[] {
  const { schedule, now, sundayHalfMode, currentBlock } = params;
  const alerts: ActiveRuleAlert[] = [];
  const curMinutes = now.getHours() * 60 + now.getMinutes();
  const isSunday = now.getDay() === 0;

  if (isSunday && sundayHalfMode) {
    alerts.push({
      id: 'sunday-half',
      title: 'Sunday Half-Block Recovery Active',
      detail: 'Study & programming blocks are halved today for revision and recovery.',
      tone: 'emerald',
    });
  }

  if (currentBlock && (currentBlock.category === 'cs' || currentBlock.category === 'english')) {
    alerts.push({
      id: 'phone-lock',
      title: 'Deep Block Rule: Phone Out of Reach',
      detail: `Active focus block "${currentBlock.title}" — keep distractions away.`,
      tone: 'indigo',
    });
  }

  // Caffeine cutoff after 2:00 PM (14:00 - 21:00)
  if (curMinutes >= 14 * 60 && curMinutes < 21 * 60) {
    alerts.push({
      id: 'caffeine-cutoff',
      title: 'No Caffeine After 2:00 PM',
      detail: 'Protect tonight’s deep sleep cycle — switch to water or herbal tea.',
      tone: 'amber',
    });
  }

  // Screen-off wind-down 45 min before sleep block
  if (schedule) {
    const sleepBlock = schedule.blocks.find((b) => b.category === 'sleep');
    if (sleepBlock) {
      const sleepStart = timeToMinutes(sleepBlock.startTime);
      const windDownStart = sleepStart - 45;
      if (curMinutes >= windDownStart && curMinutes < sleepStart) {
        const minsLeft = sleepStart - curMinutes;
        alerts.push({
          id: 'wind-down-screens',
          title: `Screen-Off Wind-Down (${minsLeft}m to Sleep)`,
          detail: 'Dim lights, put phone away, and prepare for sleep.',
          tone: 'violet',
        });
      }
    }
  }

  return alerts;
}

/**
 * Counts how many uncompleted blocks before `now` have already passed (missed).
 */
export function countMissedBlocks(
  blocks: TimetableBlock[],
  executions: Record<string, boolean>,
  dateStr: string,
  nowMinutes: number
): number {
  let missed = 0;
  for (const b of blocks) {
    if (b.category === 'sleep') continue;
    const done = Boolean(executions[`${dateStr}_${b.id}`]);
    if (done) continue;
    const start = timeToMinutes(b.startTime);
    const end = timeToMinutes(b.endTime);
    if (end <= start) continue; // skip overnight wrap blocks
    if (end <= nowMinutes) {
      missed++;
    }
  }
  return missed;
}

/**
 * Live Missed-Block Auto-Rescheduler:
 * Takes uncompleted daytime blocks that were missed or are upcoming and shifts
 * them sequentially starting from `startFromMinutes` (rounded up to nearest 5 min),
 * stopping cleanly before the sleep block so sleep time stays protected.
 */
export function rescheduleMissedBlocks(params: {
  blocks: TimetableBlock[];
  executions: Record<string, boolean>;
  dateStr: string;
  nowMinutes: number;
  sundayHalfMode?: boolean;
  isSunday?: boolean;
}): { updatedBlocks: TimetableBlock[]; shiftedCount: number } {
  const { blocks, executions, dateStr, nowMinutes, sundayHalfMode = false, isSunday = false } = params;

  const sleepBlock = blocks.find((b) => b.category === 'sleep');
  const sleepCeiling = sleepBlock ? timeToMinutes(sleepBlock.startTime) : 23 * 60 + 30;

  // Round cursor up to next 5-minute mark
  let cursor = Math.ceil(nowMinutes / 5) * 5;
  let shiftedCount = 0;

  const sorted = [...blocks].sort((a, b) => a.sortOrder - b.sortOrder);

  const updatedBlocks = sorted.map((block) => {
    const done = Boolean(executions[`${dateStr}_${block.id}`]);
    const start = timeToMinutes(block.startTime);
    const end = timeToMinutes(block.endTime);
    const isOvernight = end <= start;

    // Keep completed blocks, sleep blocks, and future blocks that haven't collided
    if (done || block.category === 'sleep' || isOvernight) {
      return block;
    }

    // Only shift blocks that are missed (end <= nowMinutes) or pushed by cursor
    if (end <= nowMinutes || start < cursor) {
      let duration = calculateBlockDurationMinutes(block.startTime, block.endTime);
      if (sundayHalfMode && isSunday && (block.category === 'cs' || block.category === 'english')) {
        duration = Math.max(15, Math.round(duration / 2));
      }

      if (cursor + duration > sleepCeiling) {
        // Cannot fit before sleep; keep original to avoid violating sleep rule
        return block;
      }

      const newStart = minutesToTime(cursor);
      const newEnd = minutesToTime(cursor + duration);
      cursor += duration;
      shiftedCount++;

      return {
        ...block,
        startTime: newStart,
        endTime: newEnd,
      };
    }

    // Future block still fits after cursor
    cursor = Math.max(cursor, end);
    return block;
  });

  return { updatedBlocks, shiftedCount };
}

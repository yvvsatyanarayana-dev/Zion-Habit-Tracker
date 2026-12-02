export interface ZionSnapshotPayload {
  app?: string;
  version?: string;
  exported_at?: string;
  habits?: any[];
  checkins?: any[];
  settings?: Record<string, any>;
  dependencies?: any[];
  wellness_logs?: any[] | Record<string, any>;
  skip_reasons?: any[] | Record<string, any>;
  users?: any[];
  routines?: any[];
  streak_shields?: {
    available?: number;
    totalEarned?: number;
    shieldDates?: string[];
  };
  focus_sessions?: any[];
  timetable_schedules?: any[];
  timetable_executions?: Record<string, any>;
  rpg_profile?: Record<string, any> | null;
  habit_stacks?: any[];
  habit_proofs?: any[];
}

export interface MergeStats {
  habitsTotal: number;
  habitsAdded: number;
  checkinsTotal: number;
  checkinsAdded: number;
  routinesTotal: number;
  schedulesTotal: number;
}

function toArray<T>(val: T[] | Record<string, T> | undefined): T[] {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'object') return Object.values(val);
  return [];
}

function pickNewer<T extends { updated_at?: string; created_at?: string }>(a: T, b: T): T {
  const ta = Date.parse(a.updated_at || a.created_at || '') || 0;
  const tb = Date.parse(b.updated_at || b.created_at || '') || 0;
  return tb > ta ? b : a;
}

/**
 * Pure deterministic 2-way merge of two Zion data snapshots (e.g. Windows + Android).
 * Preserves all habits, check-ins, routines, timetables, wellness logs, and streak shields
 * from both devices without overwriting newer progress.
 */
export function mergeZionSnapshots(
  local: ZionSnapshotPayload,
  remote: ZionSnapshotPayload
): { merged: ZionSnapshotPayload; stats: MergeStats } {
  // 1. Habits (union by id)
  const localHabits = Array.isArray(local.habits) ? local.habits : [];
  const remoteHabits = Array.isArray(remote.habits) ? remote.habits : [];
  const habitMap = new Map<string, any>();
  for (const h of localHabits) {
    if (h?.id) habitMap.set(h.id, h);
  }
  let habitsAdded = 0;
  for (const h of remoteHabits) {
    if (!h?.id) continue;
    const existing = habitMap.get(h.id);
    if (!existing) {
      habitMap.set(h.id, h);
      habitsAdded++;
    } else {
      habitMap.set(h.id, pickNewer(existing, h));
    }
  }

  // 2. Checkins (union by habit_id + date)
  const localCheckins = Array.isArray(local.checkins) ? local.checkins : [];
  const remoteCheckins = Array.isArray(remote.checkins) ? remote.checkins : [];
  const checkinMap = new Map<string, any>();
  for (const c of localCheckins) {
    if (c?.habit_id && c?.date) {
      checkinMap.set(`${c.habit_id}_${c.date}`, c);
    }
  }
  let checkinsAdded = 0;
  for (const c of remoteCheckins) {
    if (!c?.habit_id || !c?.date) continue;
    const key = `${c.habit_id}_${c.date}`;
    const existing = checkinMap.get(key);
    if (!existing) {
      checkinMap.set(key, c);
      checkinsAdded++;
    } else {
      const mergedCheckin = {
        ...existing,
        ...c,
        completed: Boolean(existing.completed || c.completed),
        value: Math.max(Number(existing.value || 0), Number(c.value || 0)),
        note: (c.note && c.note.length > (existing.note?.length || 0)) ? c.note : (existing.note || c.note || ''),
        mood: c.mood || existing.mood,
      };
      checkinMap.set(key, mergedCheckin);
    }
  }

  // 3. Wellness logs (union by date)
  const wellnessMap = new Map<string, any>();
  for (const w of toArray(local.wellness_logs)) {
    if (w?.date) wellnessMap.set(w.date, w);
  }
  for (const w of toArray(remote.wellness_logs)) {
    if (w?.date) {
      const existing = wellnessMap.get(w.date);
      wellnessMap.set(w.date, existing ? pickNewer(existing, w) : w);
    }
  }

  // 4. Skip reasons (union by habit_id + date)
  const skipMap = new Map<string, any>();
  for (const s of toArray(local.skip_reasons)) {
    if (s?.habit_id && s?.date) skipMap.set(`${s.habit_id}_${s.date}`, s);
  }
  for (const s of toArray(remote.skip_reasons)) {
    if (s?.habit_id && s?.date) skipMap.set(`${s.habit_id}_${s.date}`, s);
  }

  // 5. Dependencies
  const depMap = new Map<string, any>();
  for (const d of [...(local.dependencies || []), ...(remote.dependencies || [])]) {
    if (d?.habit_id && d?.depends_on_id) {
      depMap.set(`${d.habit_id}_${d.depends_on_id}_${d.type || 'prerequisite'}`, d);
    }
  }

  // 6. Routines (union by id)
  const routineMap = new Map<string, any>();
  for (const r of [...(local.routines || []), ...(remote.routines || [])]) {
    if (r?.id) routineMap.set(r.id, r);
  }

  // 7. Focus sessions (union by id)
  const focusMap = new Map<string, any>();
  for (const f of [...(local.focus_sessions || []), ...(remote.focus_sessions || [])]) {
    if (f?.id) focusMap.set(f.id, f);
  }

  // 8. Timetable schedules (union by id)
  const scheduleMap = new Map<string, any>();
  for (const s of [...(local.timetable_schedules || []), ...(remote.timetable_schedules || [])]) {
    if (s?.id) {
      const existing = scheduleMap.get(s.id);
      scheduleMap.set(s.id, existing ? pickNewer(existing, s) : s);
    }
  }

  // 9. Timetable executions
  const mergedExecutions = {
    ...(local.timetable_executions || {}),
    ...(remote.timetable_executions || {}),
  };

  // 10. Streak shields
  const shieldDates = Array.from(
    new Set([
      ...(local.streak_shields?.shieldDates || []),
      ...(remote.streak_shields?.shieldDates || []),
    ])
  );
  const mergedShields = {
    available: Math.max(local.streak_shields?.available ?? 2, remote.streak_shields?.available ?? 2),
    totalEarned: Math.max(local.streak_shields?.totalEarned ?? 0, remote.streak_shields?.totalEarned ?? 0),
    shieldDates,
  };

  // 11. Users (union by id)
  const userMap = new Map<string, any>();
  for (const u of [...(local.users || []), ...(remote.users || [])]) {
    if (u?.id) userMap.set(u.id, u);
  }

  // 12. Habit stacks & proofs
  const stackMap = new Map<string, any>();
  for (const st of [...(local.habit_stacks || []), ...(remote.habit_stacks || [])]) {
    if (st?.id) stackMap.set(st.id, st);
  }
  const proofMap = new Map<string, any>();
  for (const pf of [...(local.habit_proofs || []), ...(remote.habit_proofs || [])]) {
    if (pf?.id) proofMap.set(pf.id, pf);
  }

  // 13. RPG Profile (keep higher totalXp)
  const localXp = local.rpg_profile?.totalXp || 0;
  const remoteXp = remote.rpg_profile?.totalXp || 0;
  const mergedRpg = remoteXp > localXp ? remote.rpg_profile : local.rpg_profile || remote.rpg_profile || null;

  const merged: ZionSnapshotPayload = {
    app: 'Zion Habit Tracker Studio',
    version: local.version || remote.version || '1.1.4',
    exported_at: new Date().toISOString(),
    habits: Array.from(habitMap.values()),
    checkins: Array.from(checkinMap.values()),
    settings: { ...(remote.settings || {}), ...(local.settings || {}) },
    dependencies: Array.from(depMap.values()),
    wellness_logs: Array.from(wellnessMap.values()),
    skip_reasons: Array.from(skipMap.values()),
    users: Array.from(userMap.values()),
    routines: Array.from(routineMap.values()),
    streak_shields: mergedShields,
    focus_sessions: Array.from(focusMap.values()),
    timetable_schedules: Array.from(scheduleMap.values()),
    timetable_executions: mergedExecutions,
    rpg_profile: mergedRpg,
    habit_stacks: Array.from(stackMap.values()),
    habit_proofs: Array.from(proofMap.values()),
  };

  return {
    merged,
    stats: {
      habitsTotal: merged.habits?.length || 0,
      habitsAdded,
      checkinsTotal: merged.checkins?.length || 0,
      checkinsAdded,
      routinesTotal: merged.routines?.length || 0,
      schedulesTotal: merged.timetable_schedules?.length || 0,
    },
  };
}

/**
 * Parses either a full sync code (`zion://192.168.1.10:47821?pin=123456`)
 * or a plain `IP:PORT` string.
 */
export function parseSyncEndpoint(input: string, fallbackPin = ''): { baseUrl: string; pin: string } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('zion://')) {
    try {
      const normalized = trimmed.replace(/^zion:\/\//i, 'http://');
      const url = new URL(normalized);
      const pin = url.searchParams.get('pin') || fallbackPin.trim();
      return {
        baseUrl: `http://${url.hostname}:${url.port || '47821'}`,
        pin,
      };
    } catch {
      return null;
    }
  }

  let hostPort = trimmed.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (!hostPort.includes(':')) {
    hostPort = `${hostPort}:47821`;
  }
  return {
    baseUrl: `http://${hostPort}`,
    pin: fallbackPin.trim(),
  };
}

export async function pingLanHost(baseUrl: string, pin: string): Promise<{ ok: boolean; deviceName?: string; error?: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${baseUrl}/ping`, {
      method: 'GET',
      headers: { 'x-zion-pin': pin },
      signal: controller.signal,
    });
    clearTimeout(timer);
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || `HTTP ${res.status}` };
    }
    return { ok: true, deviceName: data.deviceName };
  } catch (err: any) {
    return { ok: false, error: err?.name === 'AbortError' ? 'Connection timed out' : (err?.message || 'Host unreachable') };
  }
}

export async function pullFromLanHost(baseUrl: string, pin: string): Promise<ZionSnapshotPayload> {
  const res = await fetch(`${baseUrl}/sync/export`, {
    method: 'GET',
    headers: { 'x-zion-pin': pin },
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Pull failed (HTTP ${res.status})`);
  }
  return data.payload as ZionSnapshotPayload;
}

export async function pushToLanHost(baseUrl: string, pin: string, payload: ZionSnapshotPayload): Promise<void> {
  const res = await fetch(`${baseUrl}/sync/import`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-zion-pin': pin,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Push failed (HTTP ${res.status})`);
  }
}

export async function smartMergeWithLanHost(
  baseUrl: string,
  pin: string,
  localPayload: ZionSnapshotPayload
): Promise<{ merged: ZionSnapshotPayload; stats: MergeStats }> {
  const res = await fetch(`${baseUrl}/sync/merge`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-zion-pin': pin,
    },
    body: JSON.stringify(localPayload),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Merge failed (HTTP ${res.status})`);
  }
  return {
    merged: data.merged as ZionSnapshotPayload,
    stats: data.stats as MergeStats,
  };
}

import {
  DayId,
  DayPlan,
  ExerciseSessionLog,
  ExerciseTemplate,
  PersistedState,
  SetLog,
  TrackingMode,
  UnitPreference,
  WorkoutSession,
} from '../types';

export const DEFAULT_ROTATION_ORDER: DayId[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function makeSessionKey(date: string, dayId: DayId): string {
  return `${date}::${dayId}`;
}

export function setHasData(set: SetLog): boolean {
  return (
    set.completed ||
    Boolean(set.tillFailure) ||
    (set.reps != null && set.reps > 0) ||
    (set.seconds != null && set.seconds > 0) ||
    (set.minutes != null && set.minutes > 0)
  );
}

export function sessionHasActivity(session: WorkoutSession): boolean {
  return Object.values(session.exercises).some((ex) =>
    ex.sets.some((set) => setHasData(set))
  );
}

export function moveWorkoutToFront(
  queue: DayId[],
  workoutId: DayId
): DayId[] {
  const filtered = queue.filter((id) => id !== workoutId);
  return [workoutId, ...filtered];
}

export function moveWorkoutToBack(
  queue: DayId[],
  workoutId: DayId
): DayId[] {
  const filtered = queue.filter((id) => id !== workoutId);
  return [...filtered, workoutId];
}

/**
 * Checks if there is a past logged session (date < todayStr) that has not yet
 * rotated its workout to the back of the queue. If so, rotates the most recent
 * past workout to the back while keeping the rest of the ordering intact.
 */
export function advanceRotationIfNeeded(
  state: PersistedState,
  todayStr: string
): PersistedState {
  const pastActiveSessions = Object.values(state.sessions)
    .filter((s) => s.date < todayStr && sessionHasActivity(s))
    .sort((a, b) => {
      if (a.date !== b.date) return a.date > b.date ? -1 : 1;
      return a.updatedAt > b.updatedAt ? -1 : 1;
    });

  const latestPast = pastActiveSessions[0];
  if (!latestPast) return state;
  if (state.lastRotatedSessionKey === latestPast.id) return state;

  const baseQueue =
    state.rotationQueue && state.rotationQueue.length === 7
      ? state.rotationQueue
      : [...DEFAULT_ROTATION_ORDER];

  return {
    ...state,
    rotationQueue: moveWorkoutToBack(baseQueue, latestPast.dayId),
    lastRotatedSessionKey: latestPast.id,
  };
}

export function createEmptySet(
  trackingMode: TrackingMode,
  defaultWeight?: number
): SetLog {
  const id =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  if (trackingMode === 'timed_sec') {
    return { id, seconds: null, completed: false };
  }
  if (trackingMode === 'duration_min') {
    return { id, minutes: null, completed: false };
  }
  return {
    id,
    weight: defaultWeight ?? null,
    reps: null,
    tillFailure: false,
    completed: false,
  };
}

export function createInitialExerciseLog(
  template: ExerciseTemplate
): ExerciseSessionLog {
  const count = Math.max(1, template.targetSets);
  return {
    exerciseId: template.id,
    exerciseName: template.name,
    trackingMode: template.trackingMode,
    sets: Array.from({ length: count }, () =>
      createEmptySet(template.trackingMode, template.defaultWeight)
    ),
    note: '',
  };
}

export function findPreviousExerciseLog(
  sessions: Record<string, WorkoutSession>,
  exerciseId: string,
  beforeDate: string
): { date: string; unit: UnitPreference; log: ExerciseSessionLog } | null {
  const candidates = Object.values(sessions)
    .filter((s) => s.date < beforeDate)
    .sort((a, b) => (a.date > b.date ? -1 : 1));

  for (const session of candidates) {
    const log = session.exercises[exerciseId];
    if (!log) continue;
    if (log.sets.some((set) => setHasData(set))) {
      return { date: session.date, unit: session.unit, log };
    }
  }
  return null;
}

export function formatSetSummary(
  log: ExerciseSessionLog,
  unit: UnitPreference
): string {
  const activeSets = log.sets.filter((s) => setHasData(s));
  if (activeSets.length === 0) return 'No sets logged';

  if (log.trackingMode === 'timed_sec') {
    return activeSets.map((s) => `${s.seconds ?? 0}s`).join(', ');
  }
  if (log.trackingMode === 'duration_min') {
    return activeSets.map((s) => `${s.minutes ?? 0} min`).join(', ');
  }
  return activeSets
    .map((s) => {
      const repLabel = s.tillFailure ? 'Till failure' : `${s.reps ?? 0}`;
      if (s.weight != null && s.weight > 0) {
        return `${s.weight}${unit} × ${repLabel}`;
      }
      return s.tillFailure ? 'Till failure' : `${repLabel} reps`;
    })
    .join(', ');
}

export function computeSessionStats(
  dayPlan: DayPlan,
  session: WorkoutSession | undefined
): {
  completedSets: number;
  totalTargetSets: number;
  completedExercises: number;
  totalExercises: number;
  totalVolume: number;
  pct: number;
} {
  let completedSets = 0;
  let totalTargetSets = 0;
  let completedExercises = 0;
  let totalExercises = 0;
  let totalVolume = 0;

  for (const ex of dayPlan.exercises) {
    const log = session?.exercises[ex.id];
    const exCompleted = log?.sets.filter((s) => s.completed).length ?? 0;
    const exTarget = Math.max(ex.targetSets, log?.sets.length ?? ex.targetSets);

    if (!ex.optional || exCompleted > 0) {
      totalExercises += 1;
      totalTargetSets += exTarget;
      completedSets += exCompleted;
      if (exCompleted >= ex.targetSets && exCompleted > 0) {
        completedExercises += 1;
      }
    }

    if (log && ex.trackingMode === 'weight_reps') {
      for (const s of log.sets) {
        if (s.completed && s.weight && s.reps) {
          totalVolume += s.weight * s.reps;
        }
      }
    }
  }

  const pct =
    totalTargetSets > 0
      ? Math.min(100, Math.round((completedSets / totalTargetSets) * 100))
      : 0;

  return {
    completedSets,
    totalTargetSets,
    completedExercises,
    totalExercises,
    totalVolume: Math.round(totalVolume),
    pct,
  };
}

export interface ExerciseHistoryPoint {
  date: string;
  unit: UnitPreference;
  maxWeight: number;
  totalReps: number;
  totalVolume: number;
  est1RM: number;
  maxSeconds: number;
  totalMinutes: number;
  setsSummary: string;
  note?: string;
}

export function computeExerciseHistory(
  sessions: Record<string, WorkoutSession>,
  exerciseId: string
): ExerciseHistoryPoint[] {
  const points: ExerciseHistoryPoint[] = [];

  const sorted = Object.values(sessions).sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0
  );

  for (const session of sorted) {
    const log = session.exercises[exerciseId];
    if (!log) continue;

    const validSets = log.sets.filter((s) => setHasData(s));
    if (validSets.length === 0) continue;

    let maxWeight = 0;
    let totalReps = 0;
    let totalVolume = 0;
    let est1RM = 0;
    let maxSeconds = 0;
    let totalMinutes = 0;

    for (const s of validSets) {
      const w = s.weight ?? 0;
      const r = s.reps ?? 0;
      const sec = s.seconds ?? 0;
      const min = s.minutes ?? 0;
      if (w > maxWeight) maxWeight = w;
      totalReps += r;
      totalVolume += w * r;
      if (w > 0 && r > 0) {
        const epley = r === 1 ? w : w * (1 + r / 30);
        if (epley > est1RM) est1RM = epley;
      }
      if (sec > maxSeconds) maxSeconds = sec;
      totalMinutes += min;
    }

    points.push({
      date: session.date,
      unit: session.unit,
      maxWeight,
      totalReps,
      totalVolume: Math.round(totalVolume),
      est1RM: Math.round(est1RM * 10) / 10,
      maxSeconds,
      totalMinutes,
      setsSummary: formatSetSummary(log, session.unit),
      note: log.note,
    });
  }

  return points;
}

export function getStartOfWeekDateStr(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const day = dt.getDay(); // 0=Sun, 1=Mon
  const diffToMon = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMon);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

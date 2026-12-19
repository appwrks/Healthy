import { FERTILITY_DAY_ORDER, FERTILITY_PLAN } from './fertilityPlan';
import {
  FertilityDayId,
  FertilityDayPlan,
  FertilityExerciseLog,
  FertilityExerciseTemplate,
  FertilityLocation,
  FertilityPersistedState,
  FertilitySession,
  FertilitySetLog,
} from './types';
import { getTodayDateStr } from '../utils/workoutHelpers';

const FERTILITY_STORAGE_KEY = 'healthy_fertility_tracker_v1';

export function makeFertilitySessionKey(
  date: string,
  dayId: FertilityDayId,
  location: FertilityLocation
): string {
  return `${date}::${dayId}::${location}`;
}

export function getExercisesForLocation(
  day: FertilityDayPlan,
  location: FertilityLocation
): FertilityExerciseTemplate[] {
  return location === 'gym' ? day.gymExercises : day.homeExercises;
}

export function fertilitySetHasData(set: FertilitySetLog): boolean {
  return (
    set.completed ||
    (set.reps != null && set.reps > 0) ||
    (set.seconds != null && set.seconds > 0) ||
    (set.minutes != null && set.minutes > 0) ||
    (set.rounds != null && set.rounds > 0)
  );
}

export function fertilitySessionHasActivity(session: FertilitySession): boolean {
  return Object.values(session.exercises).some((ex) =>
    ex.sets.some((set) => fertilitySetHasData(set))
  );
}

export function moveFertilityDayToFront(
  queue: FertilityDayId[],
  dayId: FertilityDayId
): FertilityDayId[] {
  return [dayId, ...queue.filter((id) => id !== dayId)];
}

export function moveFertilityDayToBack(
  queue: FertilityDayId[],
  dayId: FertilityDayId
): FertilityDayId[] {
  return [...queue.filter((id) => id !== dayId), dayId];
}

function advanceFertilityRotationIfNeeded(
  state: FertilityPersistedState,
  todayStr: string
): FertilityPersistedState {
  const pastSessions = Object.values(state.sessions)
    .filter((s) => s.date < todayStr && fertilitySessionHasActivity(s))
    .sort((a, b) => {
      if (a.date !== b.date) return a.date > b.date ? -1 : 1;
      return a.updatedAt > b.updatedAt ? -1 : 1;
    });

  const latest = pastSessions[0];
  if (!latest || state.lastRotatedSessionKey === latest.id) return state;

  return {
    ...state,
    rotationQueue: moveFertilityDayToBack(state.rotationQueue, latest.dayId),
    lastRotatedSessionKey: latest.id,
  };
}

function sanitizeQueue(raw: unknown): FertilityDayId[] {
  if (!Array.isArray(raw)) return [...FERTILITY_DAY_ORDER];
  const valid = new Set<FertilityDayId>(FERTILITY_DAY_ORDER);
  const seen = new Set<FertilityDayId>();
  const out: FertilityDayId[] = [];
  for (const item of raw) {
    if (
      typeof item === 'string' &&
      valid.has(item as FertilityDayId) &&
      !seen.has(item as FertilityDayId)
    ) {
      seen.add(item as FertilityDayId);
      out.push(item as FertilityDayId);
    }
  }
  for (const id of FERTILITY_DAY_ORDER) {
    if (!seen.has(id)) out.push(id);
  }
  return out;
}

export function getDefaultFertilityState(): FertilityPersistedState {
  return {
    version: 1,
    location: 'home',
    rotationQueue: [...FERTILITY_DAY_ORDER],
    sessions: {},
    dailyBreathing: {},
    dailyWorkdayMovement: {},
  };
}

export function loadFertilityState(): FertilityPersistedState {
  try {
    const raw = localStorage.getItem(FERTILITY_STORAGE_KEY);
    if (!raw) return getDefaultFertilityState();
    const parsed = JSON.parse(raw) as Partial<FertilityPersistedState>;
    const initial: FertilityPersistedState = {
      version: 1,
      location: parsed.location === 'gym' ? 'gym' : 'home',
      rotationQueue: sanitizeQueue(parsed.rotationQueue),
      lastRotatedSessionKey: parsed.lastRotatedSessionKey,
      sessions:
        parsed.sessions && typeof parsed.sessions === 'object'
          ? parsed.sessions
          : {},
      dailyBreathing:
        parsed.dailyBreathing && typeof parsed.dailyBreathing === 'object'
          ? parsed.dailyBreathing
          : {},
      dailyWorkdayMovement:
        parsed.dailyWorkdayMovement &&
        typeof parsed.dailyWorkdayMovement === 'object'
          ? parsed.dailyWorkdayMovement
          : {},
    };
    return advanceFertilityRotationIfNeeded(initial, getTodayDateStr());
  } catch {
    return getDefaultFertilityState();
  }
}

export function saveFertilityState(state: FertilityPersistedState): void {
  try {
    localStorage.setItem(FERTILITY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function createInitialFertilityExerciseLog(
  template: FertilityExerciseTemplate
): FertilityExerciseLog {
  const count = Math.max(1, template.targetSets);
  return {
    exerciseId: template.id,
    exerciseName: template.name,
    trackingMode: template.trackingMode,
    sets: Array.from({ length: count }, () => ({
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      weight: null,
      reps: null,
      seconds: null,
      minutes: null,
      rounds: null,
      completed: false,
    })),
    note: '',
  };
}

export function computeFertilityStats(
  day: FertilityDayPlan,
  location: FertilityLocation,
  session: FertilitySession | undefined
): { completedSets: number; totalTargetSets: number; pct: number } {
  const exercises = getExercisesForLocation(day, location);
  let completedSets = 0;
  let totalTargetSets = 0;

  for (const ex of exercises) {
    const log = session?.exercises[ex.id];
    const doneCount = log?.sets.filter((s) => s.completed).length ?? 0;
    const target = Math.max(ex.targetSets, log?.sets.length ?? ex.targetSets);
    totalTargetSets += target;
    completedSets += doneCount;
  }

  const pct =
    totalTargetSets > 0
      ? Math.min(100, Math.round((completedSets / totalTargetSets) * 100))
      : 0;

  return { completedSets, totalTargetSets, pct };
}

export function getFertilityDayPlan(dayId: FertilityDayId): FertilityDayPlan {
  return (
    FERTILITY_PLAN.find((d) => d.id === dayId) ?? FERTILITY_PLAN[0]
  );
}

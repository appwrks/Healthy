import { DEFAULT_PLAN } from '../data/defaultPlan';
import { AppSettings, PersistedState, WorkoutSession } from '../types';

const STORAGE_KEY = 'healthy_workout_tracker_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  unit: 'kg',
  theme: 'system',
  restSeconds: 90,
  soundEnabled: true,
};

export function getDefaultState(): PersistedState {
  return {
    version: 1,
    plan: structuredClone(DEFAULT_PLAN),
    sessions: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      version: 1,
      plan:
        Array.isArray(parsed.plan) && parsed.plan.length === 7
          ? parsed.plan
          : structuredClone(DEFAULT_PLAN),
      sessions:
        parsed.sessions && typeof parsed.sessions === 'object'
          ? parsed.sessions
          : {},
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return getDefaultState();
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function exportSessionsToCSV(
  sessions: Record<string, WorkoutSession>
): string {
  const header = [
    'Date',
    'Day',
    'Workout',
    'Exercise',
    'Set',
    'Weight',
    'Unit',
    'Reps',
    'Seconds',
    'Minutes',
    'Completed',
    'Exercise Note',
  ].join(',');

  const rows: string[] = [header];
  const sorted = Object.values(sessions).sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0
  );

  const escapeCsv = (val: string | number | boolean | null | undefined) => {
    const str = val == null ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  for (const session of sorted) {
    for (const ex of Object.values(session.exercises)) {
      ex.sets.forEach((set, idx) => {
        if (
          !set.completed &&
          set.weight == null &&
          set.reps == null &&
          set.seconds == null &&
          set.minutes == null
        ) {
          return;
        }
        rows.push(
          [
            escapeCsv(session.date),
            escapeCsv(session.dayId),
            escapeCsv(session.dayTitle),
            escapeCsv(ex.exerciseName),
            idx + 1,
            escapeCsv(set.weight),
            escapeCsv(session.unit),
            escapeCsv(set.reps),
            escapeCsv(set.seconds),
            escapeCsv(set.minutes),
            set.completed ? 'Yes' : 'No',
            escapeCsv(ex.note ?? ''),
          ].join(',')
        );
      });
    }
  }

  return rows.join('\n');
}

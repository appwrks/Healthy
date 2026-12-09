export type DayId =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export type TrackingMode = 'weight_reps' | 'timed_sec' | 'duration_min';

export type UnitPreference = 'kg' | 'lb';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface ExerciseTemplate {
  id: string;
  name: string;
  section?: string;
  targetSets: number;
  targetRange: string;
  cue?: string;
  trackingMode: TrackingMode;
  perSide?: boolean;
  defaultWeight?: number;
  optional?: boolean;
}

export interface DayPlan {
  id: DayId;
  label: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  isRestOrRecovery?: boolean;
  exercises: ExerciseTemplate[];
}

export interface SetLog {
  id: string;
  weight?: number | null;
  reps?: number | null;
  tillFailure?: boolean;
  seconds?: number | null;
  minutes?: number | null;
  completed: boolean;
}

export interface ExerciseSessionLog {
  exerciseId: string;
  exerciseName: string;
  trackingMode: TrackingMode;
  sets: SetLog[];
  note?: string;
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  dayId: DayId;
  dayTitle: string;
  unit: UnitPreference;
  exercises: Record<string, ExerciseSessionLog>;
  sessionNote?: string;
  updatedAt: string;
}

export interface AppSettings {
  unit: UnitPreference;
  theme: ThemePreference;
  restSeconds: number;
  soundEnabled: boolean;
}

export interface PersistedState {
  version: number;
  plan: DayPlan[];
  sessions: Record<string, WorkoutSession>; // key: `${date}::${dayId}`
  settings: AppSettings;
  rotationQueue: DayId[];
  lastRotatedSessionKey?: string;
}

export type FertilityLocation = 'home' | 'gym';

export type FertilityDayId =
  | 'day1'
  | 'day2'
  | 'day3'
  | 'day4'
  | 'day5'
  | 'day6'
  | 'day7';

export type FertilityTrackingMode =
  | 'reps'
  | 'weight_reps'
  | 'timed_sec'
  | 'duration_min'
  | 'rounds';

export interface FertilityExerciseTemplate {
  id: string;
  name: string;
  section?: string;
  targetSets: number;
  targetRange: string;
  cue?: string;
  videoUrl?: string;
  trackingMode: FertilityTrackingMode;
  perSide?: boolean;
  optional?: boolean;
}

export interface FertilityDayPlan {
  id: FertilityDayId;
  dayNumber: number;
  label: string;
  title: string;
  duration: string;
  isRestOrSlowDown?: boolean;
  homeExercises: FertilityExerciseTemplate[];
  gymExercises: FertilityExerciseTemplate[];
}

export interface BreathingExercise {
  id: string;
  name: string;
  subtitle: string;
  target: string;
  suggestedSeconds: number;
  videoUrl?: string;
  steps: string[];
}

export interface WorkdayMovementItem {
  id: string;
  name: string;
  detail: string;
}

export interface FertilitySetLog {
  id: string;
  weight?: number | null;
  reps?: number | null;
  seconds?: number | null;
  minutes?: number | null;
  rounds?: number | null;
  completed: boolean;
}

export interface FertilityExerciseLog {
  exerciseId: string;
  exerciseName: string;
  trackingMode: FertilityTrackingMode;
  sets: FertilitySetLog[];
  note?: string;
}

export interface FertilitySession {
  id: string; // `${date}::${dayId}::${location}`
  date: string; // YYYY-MM-DD
  dayId: FertilityDayId;
  dayTitle: string;
  location: FertilityLocation;
  exercises: Record<string, FertilityExerciseLog>;
  breathingDone: Record<string, boolean>;
  workdayMovementCounts: Record<string, number>;
  sessionNote?: string;
  updatedAt: string;
}

export interface FertilityPersistedState {
  version: number;
  location: FertilityLocation;
  rotationQueue: FertilityDayId[];
  lastRotatedSessionKey?: string;
  sessions: Record<string, FertilitySession>;
  dailyBreathing: Record<string, Record<string, boolean>>; // date -> breathingId -> done
  dailyWorkdayMovement: Record<string, Record<string, number>>; // date -> itemId -> count
}

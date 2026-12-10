export type ExerciseMetricType = 'reps_load' | 'isometric';

export type AppTab = 'train' | 'routines' | 'history';

export interface RoutineExercise {
  id: string;
  name: string;
  metricType: ExerciseMetricType;
  targetSets: number;
  targetRange: string; // e.g., "6–8", "15–20s"
  defaultTargetValue: number; // default reps or hold seconds
  defaultLoadKg: number; // extra load in kg (0 = bodyweight)
  defaultRestSeconds: number;
}

export interface Routine {
  id: string;
  name: string;
  description: string;
  exercises: RoutineExercise[];
  createdAt: string;
  updatedAt: string;
}

export interface LoggedSet {
  id: string;
  setNumber: number;
  completed: boolean;
  /** Reps count for 'reps_load', hold duration in seconds for 'isometric' */
  value: number;
  /** Extra load in kg (0 = bodyweight, positive = weighted, negative = band-assisted) */
  loadKg: number;
}

export interface LoggedExercise {
  exerciseId: string;
  name: string;
  metricType: ExerciseMetricType;
  targetRange: string;
  defaultRestSeconds: number;
  sets: LoggedSet[];
}

export interface ActiveWorkout {
  id: string;
  routineId: string;
  routineName: string;
  startedAt: string;
  exercises: LoggedExercise[];
  notes: string;
}

export interface WorkoutSession {
  id: string;
  routineId: string;
  routineName: string;
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  exercises: LoggedExercise[];
  notes: string;
}

export interface RestTimerState {
  active: boolean;
  finished: boolean;
  exerciseName: string;
  setNumber: number;
  totalSeconds: number;
  endTimeMs: number;
  remainingSeconds: number;
}

export interface AppDataBackup {
  version: 1;
  app: 'CalisLog';
  exportedAt: string;
  routines: Routine[];
  sessions: WorkoutSession[];
}

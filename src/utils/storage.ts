import { DEFAULT_ROUTINES, DEFAULT_SESSIONS } from '../data/defaultData';
import type {
  ActiveWorkout,
  AppDataBackup,
  LoggedExercise,
  Routine,
  WorkoutSession,
} from '../types/workout';

const KEYS = {
  ROUTINES: 'calislog_routines_v1',
  SESSIONS: 'calislog_sessions_v1',
  ACTIVE_WORKOUT: 'calislog_active_workout_v1',
  INITIALIZED: 'calislog_initialized_v1',
} as const;

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function loadRoutines(): Routine[] {
  try {
    const initialized = localStorage.getItem(KEYS.INITIALIZED);
    const raw = localStorage.getItem(KEYS.ROUTINES);

    if (!initialized && !raw) {
      localStorage.setItem(KEYS.ROUTINES, JSON.stringify(DEFAULT_ROUTINES));
      localStorage.setItem(KEYS.SESSIONS, JSON.stringify(DEFAULT_SESSIONS));
      localStorage.setItem(KEYS.INITIALIZED, 'true');
      return DEFAULT_ROUTINES;
    }

    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return DEFAULT_ROUTINES;
  }
}

export function saveRoutines(routines: Routine[]): void {
  try {
    localStorage.setItem(KEYS.ROUTINES, JSON.stringify(routines));
    localStorage.setItem(KEYS.INITIALIZED, 'true');
  } catch {
    // Ignore quota errors silently in fallback
  }
}

export function loadSessions(): WorkoutSession[] {
  try {
    const raw = localStorage.getItem(KEYS.SESSIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort(
      (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
    );
  } catch {
    return [];
  }
}

export function saveSessions(sessions: WorkoutSession[]): void {
  try {
    localStorage.setItem(KEYS.SESSIONS, JSON.stringify(sessions));
  } catch {
    // Ignore quota errors
  }
}

export function loadActiveWorkout(): ActiveWorkout | null {
  try {
    const raw = localStorage.getItem(KEYS.ACTIVE_WORKOUT);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.exercises)) {
      return parsed as ActiveWorkout;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveWorkout(workout: ActiveWorkout | null): void {
  try {
    if (!workout) {
      localStorage.removeItem(KEYS.ACTIVE_WORKOUT);
    } else {
      localStorage.setItem(KEYS.ACTIVE_WORKOUT, JSON.stringify(workout));
    }
  } catch {
    // Ignore quota errors
  }
}

export function findLastExerciseLog(
  sessions: WorkoutSession[],
  exerciseId: string,
  exerciseName: string
): LoggedExercise | null {
  const normalizedTarget = exerciseName.trim().toLowerCase();
  // Sessions are sorted newest first
  for (const session of sessions) {
    const match = session.exercises.find(
      (ex) =>
        (ex.exerciseId === exerciseId ||
          ex.name.trim().toLowerCase() === normalizedTarget) &&
        ex.sets.some((s) => s.completed)
    );
    if (match) return match;
  }
  return null;
}

export function createBackupPayload(
  routines: Routine[],
  sessions: WorkoutSession[]
): AppDataBackup {
  return {
    version: 1,
    app: 'CalisLog',
    exportedAt: new Date().toISOString(),
    routines,
    sessions,
  };
}

export function parseAndValidateBackup(
  rawJson: string
): { ok: true; data: AppDataBackup } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Arquivo JSON inválido.' };
    }
    if (!Array.isArray(parsed.routines) || !Array.isArray(parsed.sessions)) {
      return {
        ok: false,
        error: 'O backup precisa conter as listas "routines" e "sessions".',
      };
    }

    const validRoutines = parsed.routines.filter(
      (r: unknown): r is Routine =>
        Boolean(r && typeof r === 'object' && 'id' in r && 'name' in r && Array.isArray((r as Routine).exercises))
    );

    const validSessions = parsed.sessions.filter(
      (s: unknown): s is WorkoutSession =>
        Boolean(
          s &&
            typeof s === 'object' &&
            'id' in s &&
            'routineName' in s &&
            'completedAt' in s &&
            Array.isArray((s as WorkoutSession).exercises)
        )
    );

    return {
      ok: true,
      data: {
        version: 1,
        app: 'CalisLog',
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
        routines: validRoutines,
        sessions: validSessions.sort(
          (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
        ),
      },
    };
  } catch {
    return { ok: false, error: 'Não foi possível ler o arquivo JSON. Verifique o formato.' };
  }
}

export function downloadJsonFile(data: AppDataBackup): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateTag = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `calislog-backup-${dateTag}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

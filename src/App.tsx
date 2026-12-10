import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Dumbbell, History, ListChecks } from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal';
import { HistoryTab } from './components/HistoryTab';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RestTimerBar } from './components/RestTimerBar';
import { RoutinesTab } from './components/RoutinesTab';
import { TrainTab } from './components/TrainTab';
import type {
  ActiveWorkout,
  AppDataBackup,
  AppTab,
  LoggedExercise,
  RestTimerState,
  Routine,
  WorkoutSession,
} from './types/workout';
import { playRestCompleteBeep, unlockAudio } from './utils/audio';
import { formatClock } from './utils/formatters';
import {
  findLastExerciseLog,
  generateId,
  loadActiveWorkout,
  loadRoutines,
  loadSessions,
  saveActiveWorkout,
  saveRoutines,
  saveSessions,
} from './utils/storage';

interface ToastState {
  id: number;
  message: string;
  type: 'success' | 'error';
}

function buildActiveWorkoutFromRoutine(
  routine: Routine,
  sessions: WorkoutSession[]
): ActiveWorkout {
  const exercises: LoggedExercise[] = routine.exercises.map((ex) => {
    const lastLog = findLastExerciseLog(sessions, ex.id, ex.name);
    const lastCompletedSets = lastLog ? lastLog.sets.filter((s) => s.completed) : [];

    const sets = Array.from({ length: ex.targetSets }, (_, idx) => {
      const refSet = lastCompletedSets[idx] ?? lastCompletedSets[lastCompletedSets.length - 1];
      return {
        id: generateId('set'),
        setNumber: idx + 1,
        completed: false,
        value: refSet ? refSet.value : ex.defaultTargetValue,
        loadKg: refSet ? refSet.loadKg : ex.defaultLoadKg,
      };
    });

    return {
      exerciseId: ex.id,
      name: ex.name,
      metricType: ex.metricType,
      targetRange: ex.targetRange,
      defaultRestSeconds: ex.defaultRestSeconds,
      sets,
    };
  });

  return {
    id: generateId('workout'),
    routineId: routine.id,
    routineName: routine.name,
    startedAt: new Date().toISOString(),
    exercises,
    notes: '',
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('train');
  const [routines, setRoutines] = useState<Routine[]>(() => loadRoutines());
  const [sessions, setSessions] = useState<WorkoutSession[]>(() => loadSessions());
  const [activeWorkout, setActiveWorkout] = useState<ActiveWorkout | null>(() =>
    loadActiveWorkout()
  );

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => {
    const current = loadActiveWorkout();
    if (!current) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(current.startedAt).getTime()) / 1000));
  });

  const [restTimer, setRestTimer] = useState<RestTimerState | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [pendingSwitchRoutine, setPendingSwitchRoutine] = useState<Routine | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const beepFiredRef = useRef<boolean>(false);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 3000);
  }, []);

  // Persist to localStorage whenever state updates
  useEffect(() => {
    saveRoutines(routines);
  }, [routines]);

  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    saveActiveWorkout(activeWorkout);
  }, [activeWorkout]);

  // Live session elapsed stopwatch (computed from startedAt wall clock)
  useEffect(() => {
    if (!activeWorkout) {
      setElapsedSeconds(0);
      return;
    }

    const startMs = new Date(activeWorkout.startedAt).getTime();
    const updateClock = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    updateClock();
    const interval = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(interval);
  }, [activeWorkout]);

  // Automatic Rest Timer wall-clock ticker
  useEffect(() => {
    if (!restTimer || !restTimer.active) return;

    const interval = window.setInterval(() => {
      const remaining = Math.ceil((restTimer.endTimeMs - Date.now()) / 1000);
      if (remaining <= 0) {
        if (!beepFiredRef.current) {
          beepFiredRef.current = true;
          if (soundEnabledRef.current) {
            playRestCompleteBeep();
          }
        }
        setRestTimer((prev) =>
          prev
            ? {
                ...prev,
                active: false,
                finished: true,
                remainingSeconds: 0,
              }
            : null
        );
      } else {
        setRestTimer((prev) =>
          prev && prev.active ? { ...prev, remainingSeconds: remaining } : prev
        );
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [restTimer?.active, restTimer?.endTimeMs]);

  // Auto-dismiss finished rest banner after 9 seconds
  useEffect(() => {
    if (!restTimer?.finished) return;
    const timeout = window.setTimeout(() => {
      setRestTimer((prev) => (prev?.finished ? null : prev));
    }, 9000);
    return () => window.clearTimeout(timeout);
  }, [restTimer?.finished]);

  const startRestTimer = (exerciseName: string, setNumber: number, seconds: number) => {
    const safeSecs = Math.max(5, Math.round(seconds));
    beepFiredRef.current = false;
    setRestTimer({
      active: true,
      finished: false,
      exerciseName,
      setNumber,
      totalSeconds: safeSecs,
      endTimeMs: Date.now() + safeSecs * 1000,
      remainingSeconds: safeSecs,
    });
  };

  const handleAdjustRestTimer = (deltaSeconds: number) => {
    setRestTimer((prev) => {
      if (!prev || !prev.active) return prev;
      const newRemaining = Math.max(0, prev.remainingSeconds + deltaSeconds);
      if (newRemaining === 0) {
        return null;
      }
      const newTotal = Math.max(prev.totalSeconds, newRemaining);
      return {
        ...prev,
        totalSeconds: newTotal,
        remainingSeconds: newRemaining,
        endTimeMs: Date.now() + newRemaining * 1000,
      };
    });
  };

  const handleSkipRestTimer = () => {
    setRestTimer(null);
  };

  const startRoutineImmediately = (routine: Routine) => {
    unlockAudio();
    const nextWorkout = buildActiveWorkoutFromRoutine(routine, sessions);
    setActiveWorkout(nextWorkout);
    setRestTimer(null);
    setActiveTab('train');
  };

  const handleStartRoutineRequest = (routine: Routine) => {
    if (activeWorkout) {
      setPendingSwitchRoutine(routine);
      return;
    }
    startRoutineImmediately(routine);
  };

  const handleSaveRoutine = (routine: Routine) => {
    setRoutines((prev) => {
      const exists = prev.some((r) => r.id === routine.id);
      if (exists) {
        return prev.map((r) => (r.id === routine.id ? routine : r));
      }
      return [routine, ...prev];
    });
    showToast(`Rotina "${routine.name}" salva.`);
  };

  const handleDeleteRoutine = (routineId: string) => {
    setRoutines((prev) => prev.filter((r) => r.id !== routineId));
    showToast('Rotina excluída.');
  };

  const handleToggleSetComplete = (exerciseIndex: number, setIndex: number) => {
    if (!activeWorkout) return;
    unlockAudio();

    const targetExercise = activeWorkout.exercises[exerciseIndex];
    const targetSet = targetExercise?.sets[setIndex];
    if (!targetExercise || !targetSet) return;

    const nextCompleted = !targetSet.completed;

    setActiveWorkout((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex, ei) => {
          if (ei !== exerciseIndex) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s, si) =>
              si === setIndex ? { ...s, completed: nextCompleted } : s
            ),
          };
        }),
      };
    });

    if (nextCompleted) {
      startRestTimer(targetExercise.name, targetSet.setNumber, targetExercise.defaultRestSeconds);
    }
  };

  const handleUpdateSetValues = (
    exerciseIndex: number,
    setIndex: number,
    patch: { value?: number; loadKg?: number }
  ) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex, ei) => {
          if (ei !== exerciseIndex) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s, si) => (si === setIndex ? { ...s, ...patch } : s)),
          };
        }),
      };
    });
  };

  const handleAddSet = (exerciseIndex: number) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex, ei) => {
          if (ei !== exerciseIndex) return ex;
          const last = ex.sets[ex.sets.length - 1];
          const nextSet = {
            id: generateId('set'),
            setNumber: ex.sets.length + 1,
            completed: false,
            value: last ? last.value : 8,
            loadKg: last ? last.loadKg : 0,
          };
          return { ...ex, sets: [...ex.sets, nextSet] };
        }),
      };
    });
  };

  const handleRemoveLastSet = (exerciseIndex: number) => {
    setActiveWorkout((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exercises: prev.exercises.map((ex, ei) => {
          if (ei !== exerciseIndex || ex.sets.length <= 1) return ex;
          return { ...ex, sets: ex.sets.slice(0, -1) };
        }),
      };
    });
  };

  const handleUpdateNotes = (notes: string) => {
    setActiveWorkout((prev) => (prev ? { ...prev, notes } : prev));
  };

  const handleFinishWorkout = () => {
    if (!activeWorkout) return;
    const completedAt = new Date().toISOString();
    const durationSeconds = Math.max(
      1,
      Math.floor((Date.now() - new Date(activeWorkout.startedAt).getTime()) / 1000)
    );

    const completedSession: WorkoutSession = {
      id: generateId('session'),
      routineId: activeWorkout.routineId,
      routineName: activeWorkout.routineName,
      startedAt: activeWorkout.startedAt,
      completedAt,
      durationSeconds,
      exercises: activeWorkout.exercises,
      notes: activeWorkout.notes.trim(),
    };

    setSessions((prev) => [completedSession, ...prev]);
    setActiveWorkout(null);
    setRestTimer(null);
    setActiveTab('history');
    showToast('Treino salvo no histórico!');
  };

  const handleDiscardWorkout = () => {
    setActiveWorkout(null);
    setRestTimer(null);
    showToast('Sessão descartada.');
  };

  const handleDeleteSession = (sessionId: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    showToast('Sessão removida do histórico.');
  };

  const handleImportBackup = (backup: AppDataBackup) => {
    setRoutines(backup.routines);
    setSessions(backup.sessions);
    showToast(
      `Backup restaurado: ${backup.routines.length} rotinas e ${backup.sessions.length} sessões.`
    );
  };

  const hasRestTimerVisible = Boolean(restTimer && (restTimer.active || restTimer.finished));

  return (
    <div className="min-h-dvh bg-[#09090b] text-zinc-50 flex flex-col">
      {/* Compact Sticky Top Header (52px) */}
      <header className="sticky top-0 z-30 h-[52px] bg-[#09090b]/90 backdrop-blur-md border-b border-[#27272a]">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('train');
            }}
            className="font-display text-lg font-extrabold tracking-tight text-zinc-50 whitespace-nowrap shrink-0"
          >
            CalisLog
          </a>

          <div className="flex items-center gap-3 shrink-0">
            {activeWorkout && (
              <button
                type="button"
                onClick={() => setActiveTab('train')}
                aria-label="Voltar ao treino em andamento"
                className="min-h-[38px] px-3 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-400 font-mono text-xs font-semibold tabular-nums flex items-center gap-1.5 hover:bg-emerald-500/20 transition-colors whitespace-nowrap shrink-0"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatClock(elapsedSeconds)}</span>
              </button>
            )}

            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Offline Status Banner (renders only when offline) */}
      <OfflineBanner />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[60px] left-1/2 -translate-x-1/2 z-50 px-4 w-full max-w-sm pointer-events-none"
        >
          <div
            className={`rounded-xl border px-4 py-3 text-sm font-medium shadow-xl text-center ${
              toast.type === 'error'
                ? 'bg-red-950/95 border-red-500/50 text-red-100'
                : 'bg-[#18181b]/95 border-emerald-500/50 text-zinc-50'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      {/* Main Scrollable Content */}
      <main
        id="top"
        className={`flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 ${
          hasRestTimerVisible ? 'pb-40' : 'pb-24'
        }`}
      >
        {activeTab === 'train' && (
          <TrainTab
            routines={routines}
            sessions={sessions}
            activeWorkout={activeWorkout}
            elapsedSeconds={elapsedSeconds}
            hasRestTimerVisible={hasRestTimerVisible}
            onStartRoutine={handleStartRoutineRequest}
            onToggleSetComplete={handleToggleSetComplete}
            onUpdateSetValues={handleUpdateSetValues}
            onAddSet={handleAddSet}
            onRemoveLastSet={handleRemoveLastSet}
            onUpdateNotes={handleUpdateNotes}
            onFinishWorkout={handleFinishWorkout}
            onDiscardWorkout={handleDiscardWorkout}
            onGoToRoutines={() => setActiveTab('routines')}
          />
        )}

        {activeTab === 'routines' && (
          <RoutinesTab
            routines={routines}
            hasActiveWorkout={Boolean(activeWorkout)}
            onSaveRoutine={handleSaveRoutine}
            onDeleteRoutine={handleDeleteRoutine}
            onStartRoutine={handleStartRoutineRequest}
          />
        )}

        {activeTab === 'history' && (
          <HistoryTab
            routines={routines}
            sessions={sessions}
            onDeleteSession={handleDeleteSession}
            onImportBackup={handleImportBackup}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Floating Rest Timer Countdown */}
      <RestTimerBar
        timer={restTimer}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        onAdjust={handleAdjustRestTimer}
        onSkip={handleSkipRestTimer}
      />

      {/* Fixed Bottom Navigation (3 Tabs) */}
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#09090b]/95 backdrop-blur-md border-t border-[#27272a] pb-safe"
      >
        <div className="max-w-5xl mx-auto grid grid-cols-3 h-16">
          <button
            type="button"
            onClick={() => setActiveTab('train')}
            aria-current={activeTab === 'train' ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'train'
                ? 'text-[#10b981]'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <Dumbbell
              className={`w-5 h-5 ${activeTab === 'train' ? 'stroke-[2.5]' : 'stroke-[1.9]'}`}
            />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
              Treinar
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('routines')}
            aria-current={activeTab === 'routines' ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'routines'
                ? 'text-[#10b981]'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <ListChecks
              className={`w-5 h-5 ${activeTab === 'routines' ? 'stroke-[2.5]' : 'stroke-[1.9]'}`}
            />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
              Rotinas
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            aria-current={activeTab === 'history' ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              activeTab === 'history'
                ? 'text-[#10b981]'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            <History
              className={`w-5 h-5 ${activeTab === 'history' ? 'stroke-[2.5]' : 'stroke-[1.9]'}`}
            />
            <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
              Histórico
            </span>
          </button>
        </div>
      </nav>

      {/* Switch Active Routine Confirmation */}
      <ConfirmModal
        open={pendingSwitchRoutine !== null}
        title="Substituir treino em andamento?"
        description={
          pendingSwitchRoutine
            ? `Você já tem "${activeWorkout?.routineName}" em andamento. Iniciar "${pendingSwitchRoutine.name}" descartará a sessão atual não salva.`
            : ''
        }
        confirmLabel="Iniciar novo treino"
        variant="danger"
        onCancel={() => setPendingSwitchRoutine(null)}
        onConfirm={() => {
          if (pendingSwitchRoutine) {
            startRoutineImmediately(pendingSwitchRoutine);
          }
          setPendingSwitchRoutine(null);
        }}
      />
    </div>
  );
}

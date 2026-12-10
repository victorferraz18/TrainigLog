import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Square,
  Timer,
  Trash2,
} from 'lucide-react';
import type {
  ActiveWorkout,
  LoggedExercise,
  Routine,
  WorkoutSession,
} from '../types/workout';
import {
  formatClock,
  formatDateShort,
  formatLastExerciseReference,
  formatLoad,
} from '../utils/formatters';
import { findLastExerciseLog } from '../utils/storage';
import { ConfirmModal } from './ConfirmModal';

interface TrainTabProps {
  routines: Routine[];
  sessions: WorkoutSession[];
  activeWorkout: ActiveWorkout | null;
  elapsedSeconds: number;
  hasRestTimerVisible: boolean;
  onStartRoutine: (routine: Routine) => void;
  onToggleSetComplete: (exerciseIndex: number, setIndex: number) => void;
  onUpdateSetValues: (
    exerciseIndex: number,
    setIndex: number,
    patch: { value?: number; loadKg?: number }
  ) => void;
  onAddSet: (exerciseIndex: number) => void;
  onRemoveLastSet: (exerciseIndex: number) => void;
  onUpdateNotes: (notes: string) => void;
  onFinishWorkout: () => void;
  onDiscardWorkout: () => void;
  onGoToRoutines: () => void;
}

interface IsometricStopwatchProps {
  onApplySeconds: (seconds: number) => void;
}

const IsometricStopwatch: React.FC<IsometricStopwatchProps> = ({ onApplySeconds }) => {
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);

  useEffect(() => {
    if (!running || startedAtMs === null) return;
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAtMs);
    }, 100);
    return () => window.clearInterval(id);
  }, [running, startedAtMs]);

  const seconds = Math.floor(elapsedMs / 1000);

  const toggle = () => {
    if (running) {
      setRunning(false);
    } else {
      setStartedAtMs(Date.now() - elapsedMs);
      setRunning(true);
    }
  };

  const reset = () => {
    setRunning(false);
    setElapsedMs(0);
    setStartedAtMs(null);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#09090b] border border-[#27272a] px-3 py-2">
      <div className="flex items-center gap-2">
        <Timer className="w-4 h-4 text-emerald-400 shrink-0" />
        <span className="text-xs text-zinc-400">Cronômetro hold</span>
        <span className="font-mono text-base font-bold tabular-nums text-zinc-50 ml-1">
          {formatClock(seconds)}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggle}
          className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            running
              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
              : 'bg-zinc-900 text-zinc-100 border border-[#27272a] hover:bg-zinc-800'
          }`}
        >
          {running ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Pausar</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{seconds > 0 ? 'Retomar' : 'Medir'}</span>
            </>
          )}
        </button>

        {seconds > 0 && !running && (
          <>
            <button
              type="button"
              onClick={() => {
                onApplySeconds(seconds);
                reset();
              }}
              className="min-h-[40px] px-3 rounded-lg bg-[#10b981] text-zinc-950 text-xs font-bold hover:bg-emerald-400 transition-colors whitespace-nowrap"
            >
              Aplicar {seconds}s
            </button>
            <button
              type="button"
              onClick={reset}
              aria-label="Zerar cronômetro de hold"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export const TrainTab: React.FC<TrainTabProps> = ({
  routines,
  sessions,
  activeWorkout,
  elapsedSeconds,
  hasRestTimerVisible,
  onStartRoutine,
  onToggleSetComplete,
  onUpdateSetValues,
  onAddSet,
  onRemoveLastSet,
  onUpdateNotes,
  onFinishWorkout,
  onDiscardWorkout,
  onGoToRoutines,
}) => {
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [showFinishZeroConfirm, setShowFinishZeroConfirm] = useState(false);

  // Launcher screen when no active workout is running
  if (!activeWorkout) {
    const lastSession = sessions[0] ?? null;

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Treinar</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Escolha uma rotina para iniciar a sessão com descanso automático.
          </p>
        </div>

        {/* Quick Stats Strip */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#18181b] border border-[#27272a] p-4">
            <span className="text-xs text-zinc-400 block">Sessões concluídas</span>
            <span className="font-mono text-2xl font-bold tabular-nums text-zinc-50 mt-1 block">
              {sessions.length}
            </span>
          </div>
          <div className="rounded-2xl bg-[#18181b] border border-[#27272a] p-4">
            <span className="text-xs text-zinc-400 block">Último treino</span>
            <span className="text-sm font-semibold text-zinc-100 mt-1.5 block truncate">
              {lastSession ? lastSession.routineName : 'Nenhum ainda'}
            </span>
            {lastSession && (
              <span className="font-mono text-xs text-zinc-500 tabular-nums">
                {formatDateShort(lastSession.completedAt)}
              </span>
            )}
          </div>
        </div>

        {/* Routines Selection */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-zinc-100">Iniciar sessão</h2>
            <button
              type="button"
              onClick={onGoToRoutines}
              className="min-h-[40px] px-2 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              Gerenciar rotinas
            </button>
          </div>

          {routines.length === 0 ? (
            <div className="rounded-2xl bg-[#18181b] border border-[#27272a] p-8 text-center">
              <p className="text-sm text-zinc-300 font-medium">
                Você ainda não possui rotinas cadastradas.
              </p>
              <button
                type="button"
                onClick={onGoToRoutines}
                className="mt-4 min-h-[48px] px-5 rounded-xl bg-[#10b981] text-zinc-950 text-sm font-bold hover:bg-emerald-400 transition-colors"
              >
                Criar rotina agora
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {routines.map((routine) => {
                const totalSets = routine.exercises.reduce((acc, ex) => acc + ex.targetSets, 0);
                const lastRun = sessions.find((s) => s.routineId === routine.id);

                return (
                  <button
                    key={routine.id}
                    type="button"
                    onClick={() => onStartRoutine(routine)}
                    className="group text-left rounded-2xl bg-[#18181b] border border-[#27272a] hover:border-emerald-500/60 p-5 transition-all active:scale-[0.99] flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-lg font-bold text-zinc-50 group-hover:text-emerald-400 transition-colors">
                          {routine.name}
                        </h3>
                        <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-emerald-400 shrink-0 mt-0.5 transition-colors" />
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs font-mono tabular-nums text-zinc-400">
                        <span>{routine.exercises.length} exercícios</span>
                        <span aria-hidden="true">·</span>
                        <span>{totalSets} séries</span>
                        {lastRun && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Último em {formatDateShort(lastRun.completedAt)}</span>
                          </>
                        )}
                      </div>

                      <p className="mt-3 text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                        {routine.exercises.map((e) => e.name).join(' · ')}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400 pt-1">
                      <Play className="w-4 h-4 fill-current" />
                      <span>Começar treino</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // Active Session View
  const totalSetsCount = activeWorkout.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
  const completedSetsCount = activeWorkout.exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
    0
  );
  const progressPercent =
    totalSetsCount > 0 ? Math.round((completedSetsCount / totalSetsCount) * 100) : 0;

  const handleFinishClick = () => {
    if (completedSetsCount === 0) {
      setShowFinishZeroConfirm(true);
      return;
    }
    onFinishWorkout();
  };

  const applyStopwatchToNextSet = (exIndex: number, exercise: LoggedExercise, seconds: number) => {
    const nextUncompletedIndex = exercise.sets.findIndex((s) => !s.completed);
    const targetIdx =
      nextUncompletedIndex >= 0 ? nextUncompletedIndex : exercise.sets.length - 1;
    if (targetIdx >= 0) {
      onUpdateSetValues(exIndex, targetIdx, { value: seconds });
    }
  };

  return (
    <div className={`space-y-5 ${hasRestTimerVisible ? 'pb-28' : 'pb-6'}`}>
      {/* Active Session Overview Bar */}
      <div className="rounded-2xl bg-[#18181b] border border-[#27272a] p-4 sm:p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-zinc-50 leading-tight">
              {activeWorkout.routineName}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-mono tabular-nums text-zinc-400">
              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                <Clock className="w-3.5 h-3.5" />
                {formatClock(elapsedSeconds)}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {completedSetsCount}/{totalSetsCount} séries ({progressPercent}%)
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDiscardConfirm(true)}
            aria-label="Descartar treino atual"
            className="min-h-[44px] px-3 rounded-xl border border-[#27272a] bg-zinc-950 text-xs font-medium text-zinc-400 hover:text-red-400 hover:border-red-500/40 flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">Descartar</span>
          </button>
        </div>

        {/* Clean Progress Hairline */}
        <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
          <div
            className="h-full bg-[#10b981] transition-[width] duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Exercises Cards */}
      <div className="space-y-4">
        {activeWorkout.exercises.map((exercise, exIndex) => {
          const lastLog = findLastExerciseLog(sessions, exercise.exerciseId, exercise.name);
          const lastRef = formatLastExerciseReference(lastLog);
          const exCompleted = exercise.sets.filter((s) => s.completed).length;

          return (
            <section
              key={`${exercise.exerciseId}-${exIndex}`}
              className="rounded-2xl bg-[#18181b] border border-[#27272a] p-4 sm:p-5 space-y-4"
            >
              {/* Exercise Header */}
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base sm:text-lg font-bold text-zinc-50 leading-snug">
                    {exercise.name}
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-zinc-400 shrink-0 pt-0.5">
                    {exCompleted}/{exercise.sets.length}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono tabular-nums text-zinc-400">
                  <span>
                    Alvo: {exercise.sets.length}×{exercise.targetRange}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Descanso {exercise.defaultRestSeconds}s</span>
                  {lastRef && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-400 font-medium">{lastRef}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Optional Isometric Hold Stopwatch */}
              {exercise.metricType === 'isometric' && (
                <IsometricStopwatch
                  onApplySeconds={(secs) => applyStopwatchToNextSet(exIndex, exercise, secs)}
                />
              )}

              {/* Set Rows */}
              <div className="space-y-2.5">
                {exercise.sets.map((set, setIndex) => (
                  <div
                    key={set.id}
                    className={`rounded-xl border p-2.5 sm:p-3 transition-colors ${
                      set.completed
                        ? 'bg-emerald-950/25 border-emerald-500/40'
                        : 'bg-[#09090b] border-[#27272a]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3">
                      {/* Set Number */}
                      <span
                        className={`font-mono text-xs font-bold tabular-nums w-6 text-center shrink-0 ${
                          set.completed ? 'text-emerald-400' : 'text-zinc-500'
                        }`}
                      >
                        S{set.setNumber}
                      </span>

                      {/* Controls Area */}
                      {exercise.metricType === 'reps_load' ? (
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {/* Reps Stepper */}
                          <div className="flex items-center rounded-xl bg-[#18181b] border border-[#27272a] overflow-hidden">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSetValues(exIndex, setIndex, {
                                  value: Math.max(0, set.value - 1),
                                })
                              }
                              aria-label={`Diminuir repetições da série ${set.setNumber}`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-zinc-300 hover:bg-zinc-800 active:bg-zinc-700 transition-colors"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <div className="flex-1 flex flex-col items-center justify-center px-1">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                value={set.value}
                                onChange={(e) =>
                                  onUpdateSetValues(exIndex, setIndex, {
                                    value: Math.max(0, parseInt(e.target.value, 10) || 0),
                                  })
                                }
                                aria-label={`Repetições série ${set.setNumber}`}
                                className="w-full bg-transparent text-center font-mono text-base font-bold tabular-nums text-zinc-50 focus:outline-none"
                              />
                              <span className="text-[10px] text-zinc-500 -mt-0.5">reps</span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSetValues(exIndex, setIndex, {
                                  value: set.value + 1,
                                })
                              }
                              aria-label={`Aumentar repetições da série ${set.setNumber}`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-zinc-300 hover:bg-zinc-800 active:bg-zinc-700 transition-colors"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Extra Load Stepper */}
                          <div className="flex items-center rounded-xl bg-[#18181b] border border-[#27272a] overflow-hidden">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSetValues(exIndex, setIndex, {
                                  loadKg: Math.round((set.loadKg - 2.5) * 10) / 10,
                                })
                              }
                              aria-label={`Diminuir carga da série ${set.setNumber}`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-zinc-300 hover:bg-zinc-800 active:bg-zinc-700 transition-colors"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <div className="flex-1 flex flex-col items-center justify-center px-1">
                              <span className="font-mono text-sm font-bold tabular-nums text-zinc-100">
                                {formatLoad(set.loadKg)}
                              </span>
                              <span className="text-[10px] text-zinc-500">carga extra</span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSetValues(exIndex, setIndex, {
                                  loadKg: Math.round((set.loadKg + 2.5) * 10) / 10,
                                })
                              }
                              aria-label={`Aumentar carga da série ${set.setNumber}`}
                              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-zinc-300 hover:bg-zinc-800 active:bg-zinc-700 transition-colors"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* Isometric Hold Time Stepper */
                        <div className="flex-1 flex items-center rounded-xl bg-[#18181b] border border-[#27272a] overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSetValues(exIndex, setIndex, {
                                value: Math.max(0, set.value - 5),
                              })
                            }
                            aria-label={`Menos 5 segundos na série ${set.setNumber}`}
                            className="min-h-[46px] px-2.5 sm:px-3.5 text-xs font-mono font-semibold text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 border-r border-[#27272a] transition-colors"
                          >
                            -5s
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSetValues(exIndex, setIndex, {
                                value: Math.max(0, set.value - 1),
                              })
                            }
                            aria-label={`Menos 1 segundo na série ${set.setNumber}`}
                            className="min-h-[46px] min-w-[44px] flex items-center justify-center text-zinc-300 hover:bg-zinc-800 active:bg-zinc-700 transition-colors"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <div className="flex-1 flex flex-col items-center justify-center px-1">
                            <div className="flex items-baseline justify-center gap-0.5">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                value={set.value}
                                onChange={(e) =>
                                  onUpdateSetValues(exIndex, setIndex, {
                                    value: Math.max(0, parseInt(e.target.value, 10) || 0),
                                  })
                                }
                                aria-label={`Tempo em segundos série ${set.setNumber}`}
                                className="w-12 bg-transparent text-center font-mono text-base font-bold tabular-nums text-zinc-50 focus:outline-none"
                              />
                              <span className="font-mono text-xs text-zinc-400">s</span>
                            </div>
                            <span className="text-[10px] text-zinc-500 -mt-0.5">hold</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSetValues(exIndex, setIndex, {
                                value: set.value + 1,
                              })
                            }
                            aria-label={`Mais 1 segundo na série ${set.setNumber}`}
                            className="min-h-[46px] min-w-[44px] flex items-center justify-center text-zinc-300 hover:bg-zinc-800 active:bg-zinc-700 transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSetValues(exIndex, setIndex, {
                                value: set.value + 5,
                              })
                            }
                            aria-label={`Mais 5 segundos na série ${set.setNumber}`}
                            className="min-h-[46px] px-2.5 sm:px-3.5 text-xs font-mono font-semibold text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 border-l border-[#27272a] transition-colors"
                          >
                            +5s
                          </button>
                        </div>
                      )}

                      {/* 1-Tap Completion Checkbox (>= 48x48px) */}
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={set.completed}
                        aria-label={`Marcar série ${set.setNumber} de ${exercise.name} como concluída`}
                        onClick={() => onToggleSetComplete(exIndex, setIndex)}
                        className={`min-h-[48px] min-w-[48px] rounded-xl border flex items-center justify-center transition-all active:scale-95 shrink-0 ${
                          set.completed
                            ? 'bg-[#10b981] border-[#10b981] text-zinc-950 shadow-sm shadow-emerald-500/20'
                            : 'bg-[#18181b] border-zinc-700 text-zinc-500 hover:border-emerald-500/60 hover:text-zinc-200'
                        }`}
                      >
                        <Check className={`w-5 h-5 ${set.completed ? 'stroke-[3]' : 'stroke-[2]'}`} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add / Remove Set Footer */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => onAddSet(exIndex)}
                  className="min-h-[42px] px-3 rounded-xl text-xs font-semibold text-zinc-300 hover:text-emerald-400 hover:bg-zinc-900 flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Adicionar série</span>
                </button>

                {exercise.sets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveLastSet(exIndex)}
                    className="min-h-[42px] px-3 rounded-xl text-xs font-medium text-zinc-500 hover:text-red-400 hover:bg-zinc-900 transition-colors"
                  >
                    Remover última
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Session Notes */}
      <section className="rounded-2xl bg-[#18181b] border border-[#27272a] p-4 sm:p-5 space-y-2.5">
        <label htmlFor="session-notes" className="block text-sm font-semibold text-zinc-200">
          Notas da sessão <span className="text-zinc-500 font-normal">(opcional)</span>
        </label>
        <textarea
          id="session-notes"
          rows={3}
          value={activeWorkout.notes}
          onChange={(e) => onUpdateNotes(e.target.value)}
          placeholder="Qualidade da execução, fadiga, RPE, ajustes de pegada..."
          className="w-full rounded-xl bg-[#09090b] border border-[#27272a] px-3.5 py-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 resize-none leading-relaxed"
        />
      </section>

      {/* Primary Finish Workout Action */}
      <div className="pt-1">
        <button
          type="button"
          onClick={handleFinishClick}
          className="w-full min-h-[54px] px-6 rounded-2xl bg-[#10b981] text-zinc-950 text-base font-bold hover:bg-emerald-400 active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/15"
        >
          <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
          <span>Finalizar Treino</span>
        </button>
      </div>

      {/* Discard Confirmation */}
      <ConfirmModal
        open={showDiscardConfirm}
        title="Descartar sessão em andamento?"
        description="As séries registradas neste treino ainda não foram salvas e serão perdidas."
        confirmLabel="Descartar treino"
        variant="danger"
        onCancel={() => setShowDiscardConfirm(false)}
        onConfirm={() => {
          setShowDiscardConfirm(false);
          onDiscardWorkout();
        }}
      />

      {/* Finish with 0 completed sets warning */}
      <ConfirmModal
        open={showFinishZeroConfirm}
        title="Nenhuma série concluída"
        description="Você ainda não marcou nenhuma série como concluída. Deseja salvar esta sessão mesmo assim?"
        confirmLabel="Salvar mesmo assim"
        variant="primary"
        onCancel={() => setShowFinishZeroConfirm(false)}
        onConfirm={() => {
          setShowFinishZeroConfirm(false);
          onFinishWorkout();
        }}
      />
    </div>
  );
};

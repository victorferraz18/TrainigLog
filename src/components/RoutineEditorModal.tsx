import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { ExerciseMetricType, Routine, RoutineExercise } from '../types/workout';
import { generateId } from '../utils/storage';

interface RoutineEditorModalProps {
  routine: Routine | null; // null = creating new routine
  onSave: (routine: Routine) => void;
  onClose: () => void;
}

function createEmptyExercise(): RoutineExercise {
  return {
    id: generateId('ex'),
    name: '',
    metricType: 'reps_load',
    targetSets: 3,
    targetRange: '8–10',
    defaultTargetValue: 8,
    defaultLoadKg: 0,
    defaultRestSeconds: 90,
  };
}

const REST_PRESETS = [60, 90, 120, 180];

export const RoutineEditorModal: React.FC<RoutineEditorModalProps> = ({
  routine,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(routine?.name ?? '');
  const [description, setDescription] = useState(routine?.description ?? '');
  const [exercises, setExercises] = useState<RoutineExercise[]>(
    routine && routine.exercises.length > 0
      ? routine.exercises.map((e) => ({ ...e }))
      : [createEmptyExercise()]
  );
  const [error, setError] = useState<string | null>(null);

  const updateExercise = (index: number, patch: Partial<RoutineExercise>) => {
    setExercises((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  };

  const handleMetricTypeChange = (index: number, metricType: ExerciseMetricType) => {
    setExercises((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        if (metricType === 'isometric') {
          return {
            ...item,
            metricType,
            targetRange: item.metricType === 'reps_load' ? '15–20s' : item.targetRange,
            defaultTargetValue: item.metricType === 'reps_load' ? 15 : item.defaultTargetValue,
            defaultLoadKg: 0,
          };
        }
        return {
          ...item,
          metricType,
          targetRange: item.metricType === 'isometric' ? '8–10' : item.targetRange,
          defaultTargetValue: item.metricType === 'isometric' ? 8 : item.defaultTargetValue,
        };
      })
    );
  };

  const addExercise = () => {
    setExercises((prev) => [...prev, createEmptyExercise()]);
  };

  const removeExercise = (index: number) => {
    setExercises((prev) => prev.filter((_, i) => i !== index));
  };

  const moveExercise = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= exercises.length) return;
    setExercises((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Informe um nome para a rotina.');
      return;
    }

    const cleanedExercises = exercises
      .map((ex) => ({
        ...ex,
        name: ex.name.trim(),
        targetRange: ex.targetRange.trim() || (ex.metricType === 'isometric' ? `${ex.defaultTargetValue}s` : `${ex.defaultTargetValue}`),
        targetSets: Math.max(1, Math.min(12, Math.round(ex.targetSets || 3))),
        defaultTargetValue: Math.max(1, Math.round(ex.defaultTargetValue || 1)),
        defaultRestSeconds: Math.max(15, Math.min(600, Math.round(ex.defaultRestSeconds || 90))),
      }))
      .filter((ex) => ex.name.length > 0);

    if (cleanedExercises.length === 0) {
      setError('Adicione pelo menos um exercício com nome.');
      return;
    }

    const nowIso = new Date().toISOString();
    onSave({
      id: routine?.id ?? generateId('routine'),
      name: trimmedName,
      description: description.trim(),
      exercises: cleanedExercises,
      createdAt: routine?.createdAt ?? nowIso,
      updatedAt: nowIso,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="routine-editor-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#09090b] border border-[#27272a] shadow-2xl overflow-hidden">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#27272a] bg-[#18181b]">
          <div>
            <h2 id="routine-editor-title" className="text-lg font-bold text-zinc-50">
              {routine ? 'Editar Rotina' : 'Nova Rotina'}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Defina exercícios, métricas e descansos padrão
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar editor"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200">
              {error}
            </div>
          )}

          {/* Routine Info */}
          <div className="space-y-4">
            <div>
              <label htmlFor="routine-name" className="block text-sm font-medium text-zinc-200 mb-1.5">
                Nome da rotina
              </label>
              <input
                id="routine-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                placeholder="Ex: Treino A - Push, Calistenia Superior"
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#18181b] border border-[#27272a] text-zinc-50 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            <div>
              <label htmlFor="routine-desc" className="block text-sm font-medium text-zinc-200 mb-1.5">
                Objetivo ou foco <span className="text-zinc-500 font-normal">(opcional)</span>
              </label>
              <input
                id="routine-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Empurrar vertical/horizontal e estabilidade escapular"
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#18181b] border border-[#27272a] text-zinc-50 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* Exercises List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-200">
                Exercícios ({exercises.length})
              </h3>
              <button
                type="button"
                onClick={addExercise}
                className="min-h-[44px] px-3.5 rounded-xl bg-zinc-900 border border-[#27272a] text-sm font-medium text-emerald-400 hover:bg-zinc-800 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar exercício</span>
              </button>
            </div>

            <div className="space-y-4">
              {exercises.map((ex, index) => (
                <div
                  key={ex.id}
                  className="rounded-2xl bg-[#18181b] border border-[#27272a] p-4 space-y-4"
                >
                  {/* Exercise Top Row */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-zinc-400 tabular-nums">
                      Exercício {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveExercise(index, -1)}
                        disabled={index === 0}
                        aria-label="Mover para cima"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 disabled:opacity-30 transition-colors"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveExercise(index, 1)}
                        disabled={index === exercises.length - 1}
                        aria-label="Mover para baixo"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 disabled:opacity-30 transition-colors"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeExercise(index)}
                        disabled={exercises.length <= 1}
                        aria-label="Remover exercício"
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-950/30 disabled:opacity-30 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Exercise Name */}
                  <input
                    type="text"
                    value={ex.name}
                    onChange={(e) => {
                      updateExercise(index, { name: e.target.value });
                      setError(null);
                    }}
                    placeholder="Nome (ex: Barra Fixa, L-Sit, Tuck Front Lever)"
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#09090b] border border-[#27272a] text-sm text-zinc-50 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />

                  {/* Metric Type Segmented Control */}
                  <div>
                    <span className="block text-xs text-zinc-400 mb-1.5">Tipo de métrica</span>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#09090b] border border-[#27272a]">
                      <button
                        type="button"
                        onClick={() => handleMetricTypeChange(index, 'reps_load')}
                        className={`min-h-[42px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          ex.metricType === 'reps_load'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40'
                            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                        }`}
                      >
                        Reps + Carga Extra
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMetricTypeChange(index, 'isometric')}
                        className={`min-h-[42px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          ex.metricType === 'isometric'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40'
                            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                        }`}
                      >
                        Isometria (Tempo)
                      </button>
                    </div>
                  </div>

                  {/* Sets, Target Range, Default Value */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <span className="block text-xs text-zinc-400 mb-1.5">Séries alvo</span>
                      <div className="flex items-center rounded-xl bg-[#09090b] border border-[#27272a] overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            updateExercise(index, { targetSets: Math.max(1, ex.targetSets - 1) })
                          }
                          aria-label="Diminuir séries"
                          className="min-h-[44px] min-w-[40px] flex items-center justify-center text-zinc-300 hover:bg-zinc-800"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="flex-1 text-center font-mono text-sm font-semibold tabular-nums text-zinc-50">
                          {ex.targetSets}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateExercise(index, { targetSets: Math.min(12, ex.targetSets + 1) })
                          }
                          aria-label="Aumentar séries"
                          className="min-h-[44px] min-w-[40px] flex items-center justify-center text-zinc-300 hover:bg-zinc-800"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-400 mb-1.5">
                        {ex.metricType === 'isometric' ? 'Faixa alvo (s)' : 'Faixa alvo (reps)'}
                      </label>
                      <input
                        type="text"
                        value={ex.targetRange}
                        onChange={(e) => updateExercise(index, { targetRange: e.target.value })}
                        placeholder={ex.metricType === 'isometric' ? '15–20s' : '6–8'}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#09090b] border border-[#27272a] font-mono text-sm tabular-nums text-zinc-50 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-xs text-zinc-400 mb-1.5">
                        {ex.metricType === 'isometric' ? 'Padrão inicial (s)' : 'Carga inicial (kg)'}
                      </label>
                      {ex.metricType === 'isometric' ? (
                        <input
                          type="number"
                          min={1}
                          max={300}
                          value={ex.defaultTargetValue}
                          onChange={(e) =>
                            updateExercise(index, {
                              defaultTargetValue: Math.max(1, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full min-h-[44px] px-3 rounded-xl bg-[#09090b] border border-[#27272a] font-mono text-sm tabular-nums text-zinc-50 focus:outline-none focus:border-emerald-500"
                        />
                      ) : (
                        <input
                          type="number"
                          step="2.5"
                          value={ex.defaultLoadKg}
                          onChange={(e) =>
                            updateExercise(index, { defaultLoadKg: Number(e.target.value) || 0 })
                          }
                          placeholder="0 = PC"
                          className="w-full min-h-[44px] px-3 rounded-xl bg-[#09090b] border border-[#27272a] font-mono text-sm tabular-nums text-zinc-50 focus:outline-none focus:border-emerald-500"
                        />
                      )}
                    </div>
                  </div>

                  {/* Rest Time */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs text-zinc-400">Descanso padrão</span>
                      <span className="font-mono text-xs font-semibold tabular-nums text-emerald-400">
                        {ex.defaultRestSeconds}s
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {REST_PRESETS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => updateExercise(index, { defaultRestSeconds: sec })}
                          className={`min-h-[40px] px-3 rounded-lg font-mono text-xs tabular-nums transition-colors ${
                            ex.defaultRestSeconds === sec
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 font-semibold'
                              : 'bg-[#09090b] text-zinc-400 border border-[#27272a] hover:text-zinc-200'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                      <div className="flex items-center ml-auto rounded-lg bg-[#09090b] border border-[#27272a] overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            updateExercise(index, {
                              defaultRestSeconds: Math.max(15, ex.defaultRestSeconds - 15),
                            })
                          }
                          aria-label="Menos 15 segundos de descanso"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-300 hover:bg-zinc-800"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateExercise(index, {
                              defaultRestSeconds: Math.min(600, ex.defaultRestSeconds + 15),
                            })
                          }
                          aria-label="Mais 15 segundos de descanso"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-300 hover:bg-zinc-800 border-l border-[#27272a]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>

        {/* Sticky Bottom Footer Actions */}
        <div className="px-5 py-4 border-t border-[#27272a] bg-[#18181b] flex items-center gap-3 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl border border-[#27272a] bg-zinc-900 text-sm font-medium text-zinc-300 hover:bg-zinc-800 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#10b981] text-zinc-950 text-sm font-bold hover:bg-emerald-400 active:scale-[0.99] transition-all"
          >
            {routine ? 'Salvar alterações' : 'Criar rotina'}
          </button>
        </div>
      </div>
    </div>
  );
};

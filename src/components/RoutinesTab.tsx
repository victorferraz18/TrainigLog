import React, { useState } from 'react';
import { Pencil, Play, Plus, Trash2 } from 'lucide-react';
import type { Routine } from '../types/workout';
import { formatLoad } from '../utils/formatters';
import { ConfirmModal } from './ConfirmModal';
import { RoutineEditorModal } from './RoutineEditorModal';

interface RoutinesTabProps {
  routines: Routine[];
  hasActiveWorkout: boolean;
  onSaveRoutine: (routine: Routine) => void;
  onDeleteRoutine: (routineId: string) => void;
  onStartRoutine: (routine: Routine) => void;
}

export const RoutinesTab: React.FC<RoutinesTabProps> = ({
  routines,
  hasActiveWorkout,
  onSaveRoutine,
  onDeleteRoutine,
  onStartRoutine,
}) => {
  const [editingRoutine, setEditingRoutine] = useState<Routine | null | undefined>(undefined);
  const [pendingDelete, setPendingDelete] = useState<Routine | null>(null);

  const handleSave = (routine: Routine) => {
    onSaveRoutine(routine);
    setEditingRoutine(undefined);
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Rotinas</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Fichas de calistenia, carga extra e isometria salvas no dispositivo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditingRoutine(null)}
          className="min-h-[48px] px-5 rounded-xl bg-[#10b981] text-zinc-950 text-sm font-bold hover:bg-emerald-400 active:scale-[0.98] transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Nova Rotina</span>
        </button>
      </div>

      {/* Empty State */}
      {routines.length === 0 ? (
        <div className="rounded-2xl bg-[#18181b] border border-[#27272a] p-8 text-center">
          <p className="text-base font-semibold text-zinc-200">Nenhuma rotina cadastrada</p>
          <p className="text-sm text-zinc-400 mt-1 max-w-sm mx-auto">
            Crie sua primeira ficha de treino definindo séries, faixa alvo e descansos.
          </p>
          <button
            type="button"
            onClick={() => setEditingRoutine(null)}
            className="mt-5 min-h-[48px] px-5 rounded-xl bg-[#10b981] text-zinc-950 text-sm font-bold hover:bg-emerald-400 transition-colors inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Criar primeira rotina</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {routines.map((routine) => {
            const totalSets = routine.exercises.reduce((acc, ex) => acc + ex.targetSets, 0);
            const isometricCount = routine.exercises.filter(
              (ex) => ex.metricType === 'isometric'
            ).length;

            return (
              <article
                key={routine.id}
                className="rounded-2xl bg-[#18181b] border border-[#27272a] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-4">
                  {/* Title & Quiet Unboxed Metadata */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold text-zinc-50 leading-snug">
                        {routine.name}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400 font-mono tabular-nums">
                        <span>{routine.exercises.length} exercícios</span>
                        <span aria-hidden="true">·</span>
                        <span>{totalSets} séries</span>
                        {isometricCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{isometricCount} isometria</span>
                          </>
                        )}
                      </div>
                      {routine.description && (
                        <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
                          {routine.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0 -mr-1.5 -mt-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingRoutine(routine)}
                        aria-label={`Editar ${routine.name}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(routine)}
                        aria-label={`Excluir ${routine.name}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-red-400 hover:bg-red-950/30 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Clean Hairline Exercise List */}
                  <ul className="divide-y divide-[#27272a] border-t border-[#27272a]">
                    {routine.exercises.map((ex) => (
                      <li
                        key={ex.id}
                        className="py-2.5 flex items-baseline justify-between gap-3 text-sm"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-zinc-200 block truncate">
                            {ex.name}
                          </span>
                          <span className="text-xs text-zinc-500">
                            {ex.metricType === 'isometric'
                              ? 'Isometria / Hold'
                              : `Reps + Carga (${formatLoad(ex.defaultLoadKg)})`}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-zinc-400 tabular-nums shrink-0">
                          {ex.targetSets}×{ex.targetRange} · {ex.defaultRestSeconds}s
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Primary One-Handed Action */}
                <button
                  type="button"
                  onClick={() => onStartRoutine(routine)}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-zinc-950 border border-[#27272a] hover:border-emerald-500/60 hover:bg-emerald-500/10 text-sm font-semibold text-emerald-400 flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {hasActiveWorkout ? 'Trocar e Iniciar Treino' : 'Iniciar este Treino'}
                  </span>
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Routine Editor Modal */}
      {editingRoutine !== undefined && (
        <RoutineEditorModal
          routine={editingRoutine}
          onSave={handleSave}
          onClose={() => setEditingRoutine(undefined)}
        />
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={pendingDelete !== null}
        title="Excluir rotina?"
        description={
          pendingDelete
            ? `A ficha "${pendingDelete.name}" será removida. Sessões já concluídas no seu histórico não serão apagadas.`
            : ''
        }
        confirmLabel="Excluir rotina"
        variant="danger"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteRoutine(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
};

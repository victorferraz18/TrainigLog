import React from 'react';
import { Bell, BellOff, CheckCircle2, FastForward, Minus, Plus, X } from 'lucide-react';
import type { RestTimerState } from '../types/workout';
import { formatClock } from '../utils/formatters';

interface RestTimerBarProps {
  timer: RestTimerState | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAdjust: (deltaSeconds: number) => void;
  onSkip: () => void;
}

export const RestTimerBar: React.FC<RestTimerBarProps> = ({
  timer,
  soundEnabled,
  onToggleSound,
  onAdjust,
  onSkip,
}) => {
  if (!timer || (!timer.active && !timer.finished)) {
    return null;
  }

  const progressPct =
    timer.totalSeconds > 0
      ? Math.max(0, Math.min(100, (timer.remainingSeconds / timer.totalSeconds) * 100))
      : 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[68px] left-0 right-0 z-30 px-3 pb-2 pointer-events-none"
    >
      <div
        className={`pointer-events-auto max-w-xl mx-auto rounded-2xl border shadow-2xl overflow-hidden transition-colors duration-200 ${
          timer.finished
            ? 'bg-emerald-950/95 border-emerald-500/70'
            : 'bg-[#18181b]/95 border-[#27272a] backdrop-blur-md'
        }`}
      >
        {/* Subtle progress bar */}
        <div className="h-1 w-full bg-zinc-800">
          <div
            className="h-full bg-[#10b981] transition-[width] duration-300 ease-linear"
            style={{ width: timer.finished ? '100%' : `${progressPct}%` }}
          />
        </div>

        <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Left: Countdown & Exercise Context */}
          <div className="flex items-center justify-between sm:justify-start gap-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              {timer.finished ? (
                <div className="flex items-center gap-2 text-emerald-300">
                  <CheckCircle2 className="w-6 h-6 shrink-0 text-[#10b981]" />
                  <div>
                    <p className="text-sm font-bold text-emerald-100 leading-tight">
                      Descanso concluído
                    </p>
                    <p className="text-xs text-emerald-300/90 truncate">
                      {timer.exerciseName} · Próxima série
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <span className="font-mono text-2xl font-bold tabular-nums tracking-tight text-zinc-50 shrink-0">
                    {formatClock(timer.remainingSeconds)}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-emerald-400">
                      Descanso · Série {timer.setNumber}
                    </p>
                    <p className="text-xs text-zinc-400 truncate max-w-[170px] sm:max-w-[200px]">
                      {timer.exerciseName}
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Mobile sound toggle */}
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Silenciar alerta sonoro' : 'Ativar alerta sonoro'}
              className="sm:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors shrink-0"
            >
              {soundEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
            </button>
          </div>

          {/* Right: Large One-Handed Controls */}
          <div className="flex items-center gap-2">
            {!timer.finished ? (
              <>
                <button
                  type="button"
                  onClick={() => onAdjust(-15)}
                  className="flex-1 sm:flex-none min-h-[44px] px-3 rounded-xl bg-zinc-900 border border-[#27272a] hover:bg-zinc-800 text-xs font-mono font-semibold tabular-nums text-zinc-200 flex items-center justify-center gap-1 transition-colors active:scale-[0.97] whitespace-nowrap"
                >
                  <Minus className="w-3.5 h-3.5" />
                  <span>15s</span>
                </button>
                <button
                  type="button"
                  onClick={() => onAdjust(30)}
                  className="flex-1 sm:flex-none min-h-[44px] px-3 rounded-xl bg-zinc-900 border border-[#27272a] hover:bg-zinc-800 text-xs font-mono font-semibold tabular-nums text-zinc-200 flex items-center justify-center gap-1 transition-colors active:scale-[0.97] whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>30s</span>
                </button>
                <button
                  type="button"
                  onClick={onSkip}
                  className="flex-1 sm:flex-none min-h-[44px] px-3.5 rounded-xl bg-[#10b981] text-zinc-950 hover:bg-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors active:scale-[0.97] whitespace-nowrap"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span>Pular</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleSound}
                  aria-label={soundEnabled ? 'Silenciar alerta sonoro' : 'Ativar alerta sonoro'}
                  className="hidden sm:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors shrink-0"
                >
                  {soundEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onSkip}
                className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-[#10b981] text-zinc-950 hover:bg-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <X className="w-4 h-4" />
                <span>Fechar</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

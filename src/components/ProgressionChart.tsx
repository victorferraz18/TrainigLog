import React, { useMemo, useState } from 'react';
import type { ExerciseMetricType, WorkoutSession } from '../types/workout';
import { formatDateShort, formatLoad } from '../utils/formatters';

interface ProgressionChartProps {
  sessions: WorkoutSession[];
}

interface ExerciseOption {
  key: string;
  name: string;
  metricType: ExerciseMetricType;
  sessionsCount: number;
}

interface DataPoint {
  sessionId: string;
  dateIso: string;
  dateLabel: string;
  value: number;
  detail: string;
}

type RepsChartMetric = 'max_load' | 'total_reps';
type IsoChartMetric = 'max_hold' | 'total_hold';

export const ProgressionChart: React.FC<ProgressionChartProps> = ({ sessions }) => {
  const exerciseOptions = useMemo<ExerciseOption[]>(() => {
    const map = new Map<string, ExerciseOption>();
    for (const session of sessions) {
      for (const ex of session.exercises) {
        const hasDone = ex.sets.some((s) => s.completed);
        if (!hasDone) continue;
        const key = ex.name.trim().toLowerCase();
        const existing = map.get(key);
        if (existing) {
          existing.sessionsCount += 1;
        } else {
          map.set(key, {
            key,
            name: ex.name.trim(),
            metricType: ex.metricType,
            sessionsCount: 1,
          });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.sessionsCount - a.sessionsCount);
  }, [sessions]);

  const [selectedKey, setSelectedKey] = useState<string>('');
  const [repsMetric, setRepsMetric] = useState<RepsChartMetric>('max_load');
  const [isoMetric, setIsoMetric] = useState<IsoChartMetric>('max_hold');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const effectiveKey =
    selectedKey && exerciseOptions.some((o) => o.key === selectedKey)
      ? selectedKey
      : exerciseOptions[0]?.key ?? '';

  const selectedOption = exerciseOptions.find((o) => o.key === effectiveKey) ?? null;

  const points = useMemo<DataPoint[]>(() => {
    if (!selectedOption) return [];
    const chronological = [...sessions].sort(
      (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
    );

    const result: DataPoint[] = [];
    for (const session of chronological) {
      const match = session.exercises.find(
        (ex) => ex.name.trim().toLowerCase() === selectedOption.key
      );
      if (!match) continue;
      const doneSets = match.sets.filter((s) => s.completed);
      if (doneSets.length === 0) continue;

      if (selectedOption.metricType === 'isometric') {
        const maxHold = Math.max(...doneSets.map((s) => s.value));
        const totalHold = doneSets.reduce((acc, s) => acc + s.value, 0);
        const val = isoMetric === 'max_hold' ? maxHold : totalHold;
        result.push({
          sessionId: session.id,
          dateIso: session.completedAt,
          dateLabel: formatDateShort(session.completedAt),
          value: val,
          detail: `${doneSets.length} séries · Máx ${maxHold}s · Total ${totalHold}s`,
        });
      } else {
        const maxLoad = Math.max(...doneSets.map((s) => s.loadKg));
        const totalReps = doneSets.reduce((acc, s) => acc + s.value, 0);
        const val = repsMetric === 'max_load' ? maxLoad : totalReps;
        result.push({
          sessionId: session.id,
          dateIso: session.completedAt,
          dateLabel: formatDateShort(session.completedAt),
          value: val,
          detail: `${doneSets.length} séries · ${totalReps} reps · Máx ${formatLoad(maxLoad)}`,
        });
      }
    }
    return result;
  }, [sessions, selectedOption, repsMetric, isoMetric]);

  if (exerciseOptions.length === 0) {
    return null;
  }

  const unit =
    selectedOption?.metricType === 'isometric'
      ? 's'
      : repsMetric === 'max_load'
      ? ' kg'
      : ' reps';

  const formatMetricValue = (v: number): string => {
    if (selectedOption?.metricType === 'reps_load' && repsMetric === 'max_load') {
      return formatLoad(v);
    }
    return `${v}${unit}`;
  };

  // SVG Coordinate math
  const width = 560;
  const height = 196;
  const padLeft = 46;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const rawValues = points.map((p) => p.value);
  const rawMin = rawValues.length ? Math.min(...rawValues) : 0;
  const rawMax = rawValues.length ? Math.max(...rawValues) : 10;
  const span = rawMax - rawMin;
  const minVal = span === 0 ? Math.max(0, rawMin - 5) : Math.max(0, Math.floor(rawMin - span * 0.15));
  const maxVal = span === 0 ? rawMax + 5 : Math.ceil(rawMax + span * 0.15);
  const range = Math.max(1, maxVal - minVal);

  const coords = points.map((pt, i) => {
    const x =
      points.length === 1
        ? padLeft + plotW / 2
        : padLeft + (i / (points.length - 1)) * plotW;
    const y = padTop + plotH - ((pt.value - minVal) / range) * plotH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const yTicks = [minVal, minVal + range / 2, maxVal].map((v) =>
    Number.isInteger(v) ? v : Math.round(v * 10) / 10
  );

  const inspected =
    activeIndex !== null && coords[activeIndex]
      ? coords[activeIndex]
      : coords[coords.length - 1] ?? null;

  const latestVal = coords.length > 0 ? coords[coords.length - 1].value : null;
  const firstVal = coords.length > 1 ? coords[0].value : null;
  const delta = latestVal !== null && firstVal !== null ? latestVal - firstVal : null;

  return (
    <section className="rounded-2xl bg-[#18181b] border border-[#27272a] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-zinc-50">Evolução por Exercício</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Toque nos pontos para inspecionar cada data
          </p>
        </div>

        <select
          aria-label="Selecionar exercício para o gráfico"
          value={effectiveKey}
          onChange={(e) => {
            setSelectedKey(e.target.value);
            setActiveIndex(null);
          }}
          className="min-h-[44px] px-3.5 rounded-xl bg-[#09090b] border border-[#27272a] text-sm font-medium text-zinc-100 focus:outline-none focus:border-emerald-500 max-w-full sm:max-w-[260px]"
        >
          {exerciseOptions.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.name} ({opt.sessionsCount})
            </option>
          ))}
        </select>
      </div>

      {/* Metric Switcher */}
      {selectedOption && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-[#09090b] border border-[#27272a] gap-1">
            {selectedOption.metricType === 'reps_load' ? (
              <>
                <button
                  type="button"
                  onClick={() => setRepsMetric('max_load')}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    repsMetric === 'max_load'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  Carga máx.
                </button>
                <button
                  type="button"
                  onClick={() => setRepsMetric('total_reps')}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    repsMetric === 'total_reps'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  Reps totais
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setIsoMetric('max_hold')}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    isoMetric === 'max_hold'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  Hold máx. (s)
                </button>
                <button
                  type="button"
                  onClick={() => setIsoMetric('total_hold')}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    isoMetric === 'total_hold'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40'
                      : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                  }`}
                >
                  Tempo total (s)
                </button>
              </>
            )}
          </div>

          {inspected && (
            <div className="text-right">
              <div className="flex items-baseline justify-end gap-2 font-mono tabular-nums">
                <span className="text-lg font-bold text-zinc-50">
                  {formatMetricValue(inspected.value)}
                </span>
                {delta !== null && delta !== 0 && (
                  <span
                    className={`text-xs font-semibold ${
                      delta > 0 ? 'text-emerald-400' : 'text-zinc-400'
                    }`}
                  >
                    {delta > 0 ? `+${delta}` : delta}
                    {unit.trim() ? ` ${unit.trim()}` : ''}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400 font-mono tabular-nums">
                {inspected.dateLabel} · {inspected.detail}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Responsive SVG Line Chart */}
      <div className="w-full overflow-hidden rounded-xl bg-[#09090b] border border-[#27272a] p-2 sm:p-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-48 sm:h-52 select-none"
          role="img"
          aria-label={`Gráfico de evolução de ${selectedOption?.name ?? 'exercício'}`}
        >
          <defs>
            <linearGradient id="calislogAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y Labels */}
          {yTicks.map((tick, idx) => {
            const y = padTop + plotH - ((tick - minVal) / range) * plotH;
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#27272a"
                  strokeWidth="1"
                  strokeDasharray={idx === 0 ? undefined : '4 4'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="#71717a"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Area Fill */}
          {areaPath && <path d={areaPath} fill="url(#calislogAreaGrad)" />}

          {/* Line Path */}
          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#10b981"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data Points & X-axis Date Labels */}
          {coords.map((pt, i) => {
            const isSelected =
              activeIndex === i || (activeIndex === null && i === coords.length - 1);
            const showDateLabel =
              coords.length <= 6 ||
              i === 0 ||
              i === coords.length - 1 ||
              i % Math.ceil(coords.length / 5) === 0;

            return (
              <g
                key={pt.sessionId}
                className="cursor-pointer"
                onClick={() => setActiveIndex(i)}
                onMouseEnter={() => setActiveIndex(i)}
              >
                {/* Invisible generous tap hitbox */}
                <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />
                {isSelected && (
                  <circle cx={pt.x} cy={pt.y} r="8" fill="#10b981" fillOpacity="0.22" />
                )}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? '5' : '3.5'}
                  fill={isSelected ? '#10b981' : '#09090b'}
                  stroke="#10b981"
                  strokeWidth="2.5"
                />
                {showDateLabel && (
                  <text
                    x={pt.x}
                    y={height - 8}
                    textAnchor="middle"
                    fill={isSelected ? '#e4e4e7' : '#71717a'}
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {pt.dateLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
};

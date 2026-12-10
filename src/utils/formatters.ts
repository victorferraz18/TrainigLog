import type { LoggedExercise, WorkoutSession } from '../types/workout';

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export function formatDurationLabel(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${String(remMins).padStart(2, '0')}m`;
  }
  if (mins === 0) {
    return `${secs}s`;
  }
  return `${mins} min`;
}

export function formatLoad(loadKg: number): string {
  if (loadKg === 0) return 'PC';
  const formatted = Number.isInteger(loadKg) ? String(loadKg) : loadKg.toFixed(1).replace('.', ',');
  return loadKg > 0 ? `+${formatted} kg` : `${formatted} kg`;
}

export function formatLoadCompact(loadKg: number): string {
  if (loadKg === 0) return 'PC';
  const formatted = Number.isInteger(loadKg) ? String(loadKg) : loadKg.toFixed(1).replace('.', ',');
  return loadKg > 0 ? `+${formatted}kg` : `${formatted}kg`;
}

export function formatDateLong(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShort(isoString: string): string {
  const date = new Date(isoString);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  }).format(date);
}

export function formatLastExerciseReference(exercise: LoggedExercise | null): string | null {
  if (!exercise) return null;
  const completedSets = exercise.sets.filter((s) => s.completed);
  if (completedSets.length === 0) return null;

  const count = completedSets.length;
  const values = completedSets.map((s) => s.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const valStr = minVal === maxVal ? `${maxVal}` : `${minVal}–${maxVal}`;

  if (exercise.metricType === 'isometric') {
    const maxLoad = Math.max(...completedSets.map((s) => s.loadKg));
    return maxLoad !== 0
      ? `Último: ${count}×${valStr}s @ ${formatLoadCompact(maxLoad)}`
      : `Último: ${count}×${valStr}s`;
  }

  const loads = completedSets.map((s) => s.loadKg);
  const maxLoad = Math.max(...loads);
  const minLoad = Math.min(...loads);
  const loadStr =
    minLoad === maxLoad
      ? formatLoadCompact(maxLoad)
      : `${formatLoadCompact(minLoad)}–${formatLoadCompact(maxLoad)}`;

  return `Último: ${count}×${valStr} @ ${loadStr}`;
}

export function formatSessionToMarkdown(session: WorkoutSession): string {
  const dateStr = formatDateLong(session.completedAt);
  const durationStr = formatDurationLabel(session.durationSeconds);

  const lines: string[] = [
    `# ${session.routineName}`,
    `**Data:** ${dateStr} | **Duração:** ${durationStr}`,
    '',
  ];

  for (const ex of session.exercises) {
    const doneSets = ex.sets.filter((s) => s.completed);
    if (doneSets.length === 0) continue;

    const metricLabel = ex.metricType === 'isometric' ? 'Isometria' : 'Reps + Carga';
    lines.push(`### ${ex.name} (${metricLabel})`);

    for (const s of doneSets) {
      if (ex.metricType === 'isometric') {
        const loadSuffix = s.loadKg !== 0 ? ` @ ${formatLoad(s.loadKg)}` : '';
        lines.push(`- Série ${s.setNumber}: **${s.value}s**${loadSuffix}`);
      } else {
        lines.push(`- Série ${s.setNumber}: **${s.value} reps** @ ${formatLoad(s.loadKg)}`);
      }
    }
    lines.push('');
  }

  if (session.notes.trim()) {
    lines.push('### Notas da Sessão');
    lines.push(`> ${session.notes.trim()}`);
    lines.push('');
  }

  lines.push('_Registrado com CalisLog_');
  return lines.join('\n');
}

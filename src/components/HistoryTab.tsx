import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppDataBackup, Routine, WorkoutSession } from '../types/workout';
import {
  formatDateLong,
  formatDurationLabel,
  formatLoad,
  formatSessionToMarkdown,
} from '../utils/formatters';
import {
  createBackupPayload,
  downloadJsonFile,
  parseAndValidateBackup,
} from '../utils/storage';
import { ConfirmModal } from './ConfirmModal';
import { ProgressionChart } from './ProgressionChart';

interface HistoryTabProps {
  routines: Routine[];
  sessions: WorkoutSession[];
  onDeleteSession: (sessionId: string) => void;
  onImportBackup: (backup: AppDataBackup) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  routines,
  sessions,
  onDeleteSession,
  onImportBackup,
  onNotify,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(sessions[0]?.id ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<WorkoutSession | null>(null);
  const [pendingImport, setPendingImport] = useState<AppDataBackup | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportJson = () => {
    const payload = createBackupPayload(routines, sessions);
    downloadJsonFile(payload);
    onNotify('Backup JSON exportado com sucesso.');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseAndValidateBackup(content);
      if ('error' in parsed) {
        onNotify(parsed.error, 'error');
      } else {
        setPendingImport(parsed.data);
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.onerror = () => {
      onNotify('Falha ao ler o arquivo selecionado.', 'error');
    };
    reader.readAsText(file);
  };

  const copyMarkdown = async (session: WorkoutSession, labelKey: string) => {
    const md = formatSessionToMarkdown(session);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedId(labelKey);
      onNotify('Treino copiado em Markdown.');
      window.setTimeout(() => setCopiedId((curr) => (curr === labelKey ? null : curr)), 2200);
    } catch {
      // Fallback textarea copy
      const textarea = document.createElement('textarea');
      textarea.value = md;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedId(labelKey);
      onNotify('Treino copiado em Markdown.');
      window.setTimeout(() => setCopiedId((curr) => (curr === labelKey ? null : curr)), 2200);
    }
  };

  const latestSession = sessions[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Header & Top Backup / Markdown Actions */}
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">Histórico</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Acompanhe sua evolução, exporte backups offline ou copie treinos em Markdown.
          </p>
        </div>

        {/* Top Action Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[46px] px-4 rounded-xl bg-[#18181b] border border-[#27272a] hover:border-zinc-600 text-xs sm:text-sm font-semibold text-zinc-100 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Exportar Backup (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[46px] px-4 rounded-xl bg-[#18181b] border border-[#27272a] hover:border-zinc-600 text-xs sm:text-sm font-semibold text-zinc-100 flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Upload className="w-4 h-4 text-zinc-400 shrink-0" />
            <span>Importar Backup (JSON)</span>
          </button>

          <button
            type="button"
            disabled={!latestSession}
            onClick={() => latestSession && copyMarkdown(latestSession, 'latest')}
            className="min-h-[46px] px-4 rounded-xl bg-[#10b981] text-zinc-950 hover:bg-emerald-400 disabled:opacity-40 disabled:pointer-events-none text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            {copiedId === 'latest' ? (
              <>
                <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
                <span>Markdown Copiado</span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4 shrink-0" />
                <span>Copiar Último (MD)</span>
              </>
            )}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      {/* Progression Chart */}
      <ProgressionChart sessions={sessions} />

      {/* Chronological Sessions List */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-bold text-zinc-100">Sessões concluídas</h2>
          <span className="font-mono text-xs tabular-nums text-zinc-500">
            {sessions.length} {sessions.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {sessions.length === 0 ? (
          <div className="rounded-2xl bg-[#18181b] border border-[#27272a] p-8 text-center">
            <p className="text-sm font-medium text-zinc-300">
              Nenhuma sessão concluída ainda.
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              Inicie uma rotina na aba Treinar e finalize a sessão para registrar sua evolução.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((session) => {
              const isExpanded = expandedId === session.id;
              const doneSetsTotal = session.exercises.reduce(
                (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
                0
              );

              return (
                <article
                  key={session.id}
                  className="rounded-2xl bg-[#18181b] border border-[#27272a] overflow-hidden"
                >
                  {/* Expandable Header */}
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : session.id)}
                    aria-expanded={isExpanded}
                    className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-zinc-800/30 transition-colors"
                  >
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-zinc-50 truncate">
                        {session.routineName}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums text-zinc-400">
                        <span>{formatDateLong(session.completedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDurationLabel(session.durationSeconds)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-400">{doneSetsTotal} séries</span>
                      </div>
                    </div>

                    <span className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-400 shrink-0">
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5" />
                      ) : (
                        <ChevronDown className="w-5 h-5" />
                      )}
                    </span>
                  </button>

                  {/* Expanded Body */}
                  {isExpanded && (
                    <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-[#27272a] space-y-4">
                      <div className="space-y-4">
                        {session.exercises.map((ex, idx) => {
                          const completedSets = ex.sets.filter((s) => s.completed);
                          if (completedSets.length === 0) return null;

                          return (
                            <div key={`${ex.exerciseId}-${idx}`} className="space-y-1.5">
                              <div className="flex items-baseline justify-between gap-2">
                                <h4 className="text-sm font-semibold text-zinc-100">{ex.name}</h4>
                                <span className="text-xs text-zinc-500">
                                  {ex.metricType === 'isometric' ? 'Isometria' : 'Reps + Carga'}
                                </span>
                              </div>

                              <ul className="divide-y divide-[#27272a]/70 rounded-xl bg-[#09090b] border border-[#27272a] px-3">
                                {completedSets.map((s) => (
                                  <li
                                    key={s.id}
                                    className="py-2 flex items-center justify-between text-xs font-mono tabular-nums"
                                  >
                                    <span className="text-zinc-500">Série {s.setNumber}</span>
                                    {ex.metricType === 'isometric' ? (
                                      <span className="text-zinc-100 font-semibold">
                                        {s.value}s hold
                                        {s.loadKg !== 0 ? ` · ${formatLoad(s.loadKg)}` : ''}
                                      </span>
                                    ) : (
                                      <span className="text-zinc-100 font-semibold">
                                        {s.value} reps ·{' '}
                                        <span className="text-emerald-400">
                                          {formatLoad(s.loadKg)}
                                        </span>
                                      </span>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          );
                        })}
                      </div>

                      {session.notes.trim() && (
                        <div className="rounded-xl bg-[#09090b] border border-[#27272a] p-3.5">
                          <span className="block text-xs font-medium text-zinc-500 mb-1">
                            Notas da sessão
                          </span>
                          <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">
                            {session.notes}
                          </p>
                        </div>
                      )}

                      {/* Session Actions */}
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => copyMarkdown(session, session.id)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#09090b] border border-[#27272a] hover:border-emerald-500/50 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 transition-colors"
                        >
                          {copiedId === session.id ? (
                            <>
                              <Check className="w-4 h-4 text-emerald-400" />
                              <span className="text-emerald-400">Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4 text-zinc-400" />
                              <span>Copiar Markdown</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setPendingDelete(session)}
                          className="min-h-[44px] px-3.5 rounded-xl text-xs font-medium text-zinc-500 hover:text-red-400 hover:bg-red-950/25 flex items-center gap-1.5 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Delete Session Modal */}
      <ConfirmModal
        open={pendingDelete !== null}
        title="Excluir sessão do histórico?"
        description={
          pendingDelete
            ? `O registro de "${pendingDelete.routineName}" (${formatDateLong(pendingDelete.completedAt)}) será removido permanentemente.`
            : ''
        }
        confirmLabel="Excluir registro"
        variant="danger"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteSession(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />

      {/* Import Backup Confirmation Modal */}
      <ConfirmModal
        open={pendingImport !== null}
        title="Restaurar backup JSON?"
        description={
          pendingImport
            ? `Isso substituirá seus dados atuais por ${pendingImport.routines.length} rotinas e ${pendingImport.sessions.length} sessões do arquivo importado.`
            : ''
        }
        confirmLabel="Restaurar dados"
        variant="primary"
        onCancel={() => setPendingImport(null)}
        onConfirm={() => {
          if (pendingImport) {
            onImportBackup(pendingImport);
          }
          setPendingImport(null);
        }}
      />
    </div>
  );
};

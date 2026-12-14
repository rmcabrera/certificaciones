import { Award, BarChart3, ChevronRight, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AttemptHistoryEntry, CertificationBank } from '../types/exam';

interface HistoryViewProps {
  history: AttemptHistoryEntry[];
  certifications: CertificationBank[];
  onOpenAttempt: (entry: AttemptHistoryEntry) => void;
}

export function HistoryView({
  history,
  certifications,
  onOpenAttempt,
}: HistoryViewProps) {
  const [filterCertId, setFilterCertId] = useState<string>('all');

  const filtered = useMemo(
    () =>
      filterCertId === 'all'
        ? history
        : history.filter((h) => h.certificationId === filterCertId),
    [history, filterCertId]
  );

  const stats = useMemo(() => {
    if (filtered.length === 0) {
      return { total: 0, avg: 0, passRate: 0, best: 0 };
    }
    const sum = filtered.reduce((acc, h) => acc + h.scorePercent, 0);
    const passed = filtered.filter((h) => h.passed).length;
    const best = Math.max(...filtered.map((h) => h.scorePercent));
    return {
      total: filtered.length,
      avg: Math.round((sum / filtered.length) * 10) / 10,
      passRate: Math.round((passed / filtered.length) * 100),
      best,
    };
  }, [filtered]);

  return (
    <div className="space-y-4 pb-24 md:pb-12">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          Historial y Estadísticas
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Registro de simulaciones completadas
        </p>
      </div>

      {/* Filter pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilterCertId('all')}
          className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold ${
            filterCertId === 'all'
              ? 'bg-amber-500 text-slate-950'
              : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          Todas
        </button>
        {certifications.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilterCertId(c.id)}
            className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold ${
              filterCertId === c.id
                ? 'bg-amber-500 text-slate-950'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {c.code}
          </button>
        ))}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <BarChart3 className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
            Promedio
          </div>
          <div className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
            {stats.avg}%
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Award className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Tasa de aprobación
          </div>
          <div className="mt-1 text-2xl font-black text-emerald-600 dark:text-emerald-400">
            {stats.passRate}%
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Simulaciones
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            {stats.total}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <Trophy className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
            Mejor puntaje
          </div>
          <div className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400">
            {stats.best}%
          </div>
        </div>
      </div>

      {/* Attempt list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
          Aún no has completado ninguna simulación. ¡Inicia una desde la pestaña
          Nubes!
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onOpenAttempt(entry)}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/80 dark:shadow-none dark:hover:border-slate-700"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {entry.certificationCode}
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    Simulación {entry.simulationIndex}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    Ciclo #{entry.cycleNumber}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {entry.correctCount}/{entry.totalCount} correctas ·{' '}
                  {new Date(entry.completedAt).toLocaleDateString('es-PE', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="text-right">
                  <div
                    className={`text-sm font-black ${
                      entry.passed
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {entry.scorePercent}%
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {entry.scaledScore}/1000
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400 dark:text-slate-500" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

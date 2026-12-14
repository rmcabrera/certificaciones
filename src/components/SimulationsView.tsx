import {
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { getProviderMeta } from '../data/providers';
import type {
  CertificationBank,
  CertificationCycle,
  SimulationMode,
  SimulationSlot,
} from '../types/exam';

interface SimulationsViewProps {
  bank: CertificationBank;
  cycle: CertificationCycle;
  onBackToClouds: () => void;
  onChangeCertification: () => void;
  onStartSimulation: (simIndex: number, mode: SimulationMode, restart?: boolean) => void;
  onReviewSimulation: (simIndex: number) => void;
  onNewCycle: () => Promise<void>;
}

export function SimulationsView({
  bank,
  cycle,
  onBackToClouds,
  onChangeCertification,
  onStartSimulation,
  onReviewSimulation,
  onNewCycle,
}: SimulationsViewProps) {
  const providerMeta = getProviderMeta(bank.provider);
  const [selectedSlot, setSelectedSlot] = useState<SimulationSlot | null>(null);
  const [confirmResetCycle, setConfirmResetCycle] = useState(false);

  const completedCount = cycle.simulations.filter((s) => s.status === 'completed').length;
  const coveredQuestions = cycle.simulations
    .filter((s) => s.status === 'completed')
    .reduce((acc, s) => acc + s.questionIds.length, 0);
  const coveragePct =
    cycle.totalQuestions > 0
      ? Math.round((coveredQuestions / cycle.totalQuestions) * 100)
      : 0;

  return (
    <div className="space-y-4 pb-24 md:pb-12">
      {/* Header & Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={onBackToClouds}
            className="rounded-lg px-2 py-1 font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-white"
          >
            Nubes
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-600" />
          <button
            type="button"
            onClick={onChangeCertification}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3 w-3" />
            {providerMeta.shortName}
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400 dark:text-slate-600" />
          <span className="font-bold text-amber-600 dark:text-amber-400">
            {bank.code}
          </span>
        </div>

        <span
          className="rounded-md px-2.5 py-1 text-[11px] font-bold uppercase text-slate-950"
          style={{ backgroundColor: bank.accentColor || '#FF9900' }}
        >
          {bank.code}
        </span>
      </div>

      <div>
        <h1 className="text-lg font-bold leading-snug text-slate-900 dark:text-white">
          {bank.name}
        </h1>
      </div>

      {/* Cycle Status Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-gradient-to-br dark:from-slate-900 dark:to-slate-900/60 dark:shadow-none">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
              <Sparkles className="h-3.5 w-3.5" />
              Ciclo #{cycle.cycleNumber}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              0% repetición
            </span>
          </div>
          <button
            type="button"
            onClick={() => setConfirmResetCycle(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-3 w-3" />
            Nuevo ciclo
          </button>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-950/60">
            <div className="text-base font-bold text-slate-900 dark:text-white">
              {cycle.simulations.length}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              Simulaciones
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-950/60">
            <div className="text-base font-bold text-amber-600 dark:text-amber-400">
              {completedCount}/{cycle.simulations.length}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              Completadas
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-950/60">
            <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">
              {coveragePct}%
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              Banco cubierto
            </div>
          </div>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all"
            style={{ width: `${coveragePct}%` }}
          />
        </div>
      </div>

      {/* Simulation List */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cycle.simulations.map((sim) => {
          const isCompleted = sim.status === 'completed';
          const isInProgress = sim.status === 'in_progress';
          const answeredCount = Object.keys(sim.answers).length;

          return (
            <div
              key={sim.index}
              className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none dark:hover:border-slate-700"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      Simulación {sim.index}
                    </span>
                    {isCompleted && (
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          sim.lastPassed
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                        }`}
                      >
                        {sim.lastPassed ? 'Aprobado' : 'No aprobado'} · {sim.lastScorePercent}%
                      </span>
                    )}
                    {isInProgress && (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                        En progreso ({answeredCount}/{sim.questionIds.length})
                      </span>
                    )}
                    {sim.status === 'pending' && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        Pendiente
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span>{sim.questionIds.length} preguntas</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {sim.durationMinutes} min
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {isCompleted ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onReviewSimulation(sim.index)}
                        className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        Revisar
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedSlot(sim)}
                        title="Repetir simulación"
                        className="rounded-xl bg-slate-100 p-2 text-slate-600 hover:text-slate-900 active:scale-95 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    </>
                  ) : isInProgress ? (
                    <button
                      type="button"
                      onClick={() => onStartSimulation(sim.index, sim.mode, false)}
                      className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 active:scale-95"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Continuar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelectedSlot(sim)}
                      className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 active:scale-95"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Iniciar
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mode Selector Modal */}
      {selectedSlot && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Simulación {selectedSlot.index} · {selectedSlot.questionIds.length} preguntas
              </h3>
              <button
                type="button"
                onClick={() => setSelectedSlot(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Selecciona cómo deseas realizar esta simulación:
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  const idx = selectedSlot.index;
                  const restart = selectedSlot.status === 'completed';
                  setSelectedSlot(null);
                  onStartSimulation(idx, 'exam', restart);
                }}
                className="flex w-full items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-left transition hover:bg-amber-500/15"
              >
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    Modo Examen Real
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    Temporizador de {selectedSlot.durationMinutes} min. Calificación y
                    explicaciones al finalizar.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  const idx = selectedSlot.index;
                  const restart = selectedSlot.status === 'completed';
                  setSelectedSlot(null);
                  onStartSimulation(idx, 'study', restart);
                }}
                className="flex w-full items-start gap-3 rounded-xl border border-sky-500/40 bg-sky-500/10 p-3.5 text-left transition hover:bg-sky-500/15"
              >
                <BookOpenCheck className="mt-0.5 h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    Modo Estudio
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    Verifica cada respuesta al instante y lee la explicación detallada.
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm New Cycle Modal */}
      {confirmResetCycle && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              ¿Iniciar Nuevo Ciclo?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Se volverán a barajar las {bank.totalQuestions} preguntas de{' '}
              <strong>{bank.code}</strong> en {cycle.simulations.length} nuevas simulaciones sin
              repetición. Tu historial de intentos completados se conservará intacto.
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmResetCycle(false)}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-100 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onNewCycle();
                  setConfirmResetCycle(false);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-slate-950"
              >
                <CheckCircle2 className="h-4 w-4" />
                Crear Ciclo #{cycle.cycleNumber + 1}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

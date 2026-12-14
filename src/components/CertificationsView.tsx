import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Cloud,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { getProviderMeta } from '../data/providers';
import type { CertificationBank, CertificationCycle } from '../types/exam';
import { ImportBankModal } from './ImportBankModal';

interface CertificationsViewProps {
  providerId: string;
  certifications: CertificationBank[];
  selectedId: string;
  cycles: Record<string, CertificationCycle>;
  onBackToClouds: () => void;
  onSelect: (id: string) => void;
  onImportBank: (bank: CertificationBank) => Promise<void>;
  onDeleteCustomBank: (id: string) => Promise<void>;
}

export function CertificationsView({
  providerId,
  certifications,
  selectedId,
  cycles,
  onBackToClouds,
  onSelect,
  onImportBank,
  onDeleteCustomBank,
}: CertificationsViewProps) {
  const [showImport, setShowImport] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const providerMeta = getProviderMeta(providerId);

  return (
    <div className="space-y-5 pb-24 md:pb-12">
      {/* Top Back + Provider Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToClouds}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-100 active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:shadow-none dark:hover:bg-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Todas las nubes
        </button>

        <button
          type="button"
          onClick={() => setShowImport(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-sm active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Importar examen
        </button>
      </div>

      {/* Provider Banner */}
      <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-md"
          style={{
            backgroundColor: providerMeta.accentColor,
            color: providerMeta.badgeTextColor,
          }}
        >
          <Cloud className="h-6 w-6 stroke-[2.2]" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {providerMeta.fullName}
            </h1>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {certifications.length > 0
              ? `${certifications.length} ${
                  certifications.length === 1 ? 'examen cargado' : 'exámenes cargados'
                } · Selecciona uno para ver sus simulaciones`
              : 'Aún no hay bancos cargados para esta nube'}
          </p>
        </div>
      </div>

      {/* Empty State or Exams Grid */}
      {certifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center dark:border-slate-700 dark:bg-slate-900/40">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: `${providerMeta.accentColor}22`,
              color: providerMeta.accentColor,
            }}
          >
            <Cloud className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            Sin exámenes en {providerMeta.shortName}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Carga tu banco de preguntas en formato JSON (por ejemplo{' '}
            {providerMeta.sampleCodes.join(', ') || 'tu certificación'}) y se generarán
            automáticamente sus simulaciones sin repetición.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 active:scale-95"
            >
              <Plus className="h-4 w-4" />
              Importar banco JSON
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {certifications.map((cert) => {
            const cycle = cycles[cert.id];
            const totalSims = cycle
              ? cycle.simulations.length
              : Math.ceil(cert.totalQuestions / (cert.questionsPerExam || 65));
            const completedSims = cycle
              ? cycle.simulations.filter((s) => s.status === 'completed').length
              : 0;
            const progressPct =
              totalSims > 0 ? Math.round((completedSims / totalSims) * 100) : 0;
            const isSelected = cert.id === selectedId;

            return (
              <div
                key={cert.id}
                className={`relative rounded-2xl border p-4 transition-all ${
                  isSelected
                    ? 'border-amber-500/70 bg-white shadow-lg shadow-amber-500/10 dark:bg-slate-900 dark:shadow-amber-500/5'
                    : 'border-slate-200 bg-white shadow-sm hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-none dark:hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(cert.id)}
                  className="w-full text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-950"
                        style={{ backgroundColor: cert.accentColor || '#FF9900' }}
                      >
                        {cert.provider}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        {cert.code}
                      </span>
                      {cert.availableLanguages?.includes('es') && (
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          EN / ES
                        </span>
                      )}
                      {!cert.isBuiltIn && (
                        <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
                          Personalizado
                        </span>
                      )}
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 dark:text-slate-500" />
                  </div>

                  <h2 className="mt-2.5 text-base font-semibold leading-snug text-slate-900 dark:text-white">
                    {cert.name}
                  </h2>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
                      {cert.totalQuestions} preguntas
                    </span>
                    <span>
                      {totalSims} simulaciones · {cert.questionsPerExam} preg.
                    </span>
                    <span>Aprobación: {cert.passingScore}%</span>
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400">
                        Ciclo #{cycle?.cycleNumber ?? 1} · {completedSims}/{totalSims}{' '}
                        completadas
                      </span>
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {progressPct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-amber-500 transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </button>

                {!cert.isBuiltIn && (
                  <div className="mt-3 flex justify-end border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    {confirmDeleteId === cert.id ? (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-rose-600 dark:text-rose-300">
                          ¿Eliminar banco?
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteCustomBank(cert.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white"
                        >
                          Sí, eliminar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg bg-slate-200 px-2.5 py-1 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(cert.id)}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Eliminar banco
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ImportBankModal
        open={showImport}
        defaultProviderId={providerId}
        onClose={() => setShowImport(false)}
        onImport={onImportBank}
      />
    </div>
  );
}

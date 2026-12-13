import {
  BookOpen,
  ChevronRight,
  Cloud,
  Layers,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { buildProviderGroups } from '../data/providers';
import type { CertificationBank, CertificationCycle } from '../types/exam';
import { ImportBankModal } from './ImportBankModal';

interface CloudProvidersViewProps {
  certifications: CertificationBank[];
  cycles: Record<string, CertificationCycle>;
  onSelectProvider: (providerId: string) => void;
  onImportBank: (bank: CertificationBank) => Promise<void>;
}

export function CloudProvidersView({
  certifications,
  cycles,
  onSelectProvider,
  onImportBank,
}: CloudProvidersViewProps) {
  const [showImport, setShowImport] = useState(false);

  const groups = useMemo(
    () => buildProviderGroups(certifications),
    [certifications]
  );

  const totals = useMemo(() => {
    const activeClouds = groups.filter((g) => g.certifications.length > 0).length;
    const totalExams = certifications.length;
    const totalQuestions = certifications.reduce((acc, c) => acc + c.totalQuestions, 0);
    const totalSimulations = Object.values(cycles).reduce(
      (acc, cyc) => acc + cyc.simulations.length,
      0
    );
    return { activeClouds, totalExams, totalQuestions, totalSimulations };
  }, [groups, certifications, cycles]);

  return (
    <div className="space-y-6 pb-24 md:pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
            <Sparkles className="h-3 w-3" />
            Multi-Nube · Sin Repetición
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white md:text-3xl">
            Plataformas Cloud
          </h1>
          <p className="mt-1 text-xs text-slate-400 md:text-sm">
            Elige el proveedor de nube para ver sus exámenes cargados o importar nuevos bancos
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowImport(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/15 transition hover:bg-amber-400 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Importar banco
        </button>
      </div>

      {/* Global KPI Summary */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-400">Nubes con bancos</div>
          <div className="mt-0.5 text-xl font-black text-white">
            {totals.activeClouds}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-400">Exámenes cargados</div>
          <div className="mt-0.5 text-xl font-black text-amber-400">
            {totals.totalExams}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-400">Preguntas totales</div>
          <div className="mt-0.5 text-xl font-black text-white">
            {totals.totalQuestions}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-400">Simulaciones listas</div>
          <div className="mt-0.5 text-xl font-black text-emerald-400">
            {totals.totalSimulations}
          </div>
        </div>
      </div>

      {/* Cloud Provider Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {groups.map(({ provider, certifications: certs }) => {
          const hasExams = certs.length > 0;
          const totalQ = certs.reduce((acc, c) => acc + c.totalQuestions, 0);
          const totalSims = certs.reduce(
            (acc, c) =>
              acc +
              (cycles[c.id]?.simulations.length ??
                Math.ceil(c.totalQuestions / (c.questionsPerExam || 65))),
            0
          );
          const completedSims = certs.reduce(
            (acc, c) =>
              acc +
              (cycles[c.id]?.simulations.filter((s) => s.status === 'completed')
                .length ?? 0),
            0
          );
          const progressPct =
            totalSims > 0 ? Math.round((completedSims / totalSims) * 100) : 0;

          return (
            <button
              key={provider.id}
              type="button"
              onClick={() => onSelectProvider(provider.id)}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left transition-all active:scale-[0.99] ${
                hasExams
                  ? 'border-slate-700/90 bg-slate-900/90 shadow-lg hover:border-amber-500/60'
                  : 'border-slate-800/80 bg-slate-900/45 hover:border-slate-700 hover:bg-slate-900/70'
              }`}
            >
              {/* Top Accent Strip */}
              <div
                className="absolute inset-x-0 top-0 h-1"
                style={{
                  backgroundColor: provider.accentColor,
                  opacity: hasExams ? 1 : 0.4,
                }}
              />

              <div>
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl shadow-md"
                    style={{
                      backgroundColor: provider.accentColor,
                      color: provider.badgeTextColor,
                    }}
                  >
                    <Cloud className="h-6 w-6 stroke-[2.2]" />
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      hasExams
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {hasExams
                      ? `${certs.length} ${certs.length === 1 ? 'examen' : 'exámenes'}`
                      : 'Sin bancos'}
                  </span>
                </div>

                <h2 className="mt-4 text-lg font-extrabold tracking-tight text-white">
                  {provider.shortName}
                </h2>
                <div className="text-xs font-medium text-slate-400">
                  {provider.fullName}
                </div>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">
                  {provider.tagline}
                </p>
              </div>

              <div className="mt-5 border-t border-slate-800/80 pt-3.5">
                {hasExams ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 text-slate-300">
                        <BookOpen className="h-3.5 w-3.5 text-amber-400" />
                        {totalQ} preg.
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-300">
                        <Layers className="h-3.5 w-3.5 text-sky-400" />
                        {totalSims} sim.
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${progressPct}%`,
                          backgroundColor: provider.accentColor,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        {completedSims}/{totalSims} completadas
                      </span>
                      <span className="inline-flex items-center font-semibold text-amber-400 group-hover:translate-x-0.5 transition-transform">
                        Ingresar <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-1">
                      {provider.sampleCodes.slice(0, 3).map((code) => (
                        <span
                          key={code}
                          className="rounded-md bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-400"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Listo para cargar JSON</span>
                      <span className="inline-flex items-center font-semibold text-slate-300 group-hover:text-amber-400">
                        Abrir <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <p className="pt-2 text-center text-[11px] text-slate-500">
        CertiPrep v1.2.0 · Roberto Cabrera — Itera Process
      </p>

      <ImportBankModal
        open={showImport}
        onClose={() => setShowImport(false)}
        onImport={onImportBank}
      />
    </div>
  );
}

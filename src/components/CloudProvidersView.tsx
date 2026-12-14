import {
  ChevronRight,
  Cloud,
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
    const totalCerts = certifications.length;
    const completedSimulations = Object.values(cycles).reduce(
      (acc, cyc) =>
        acc + cyc.simulations.filter((s) => s.status === 'completed').length,
      0
    );
    return {
      activeClouds,
      totalClouds: groups.length,
      totalCerts,
      completedSimulations,
    };
  }, [groups, certifications, cycles]);

  return (
    <div className="space-y-6 pb-24 md:pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            <Sparkles className="h-3 w-3" />
            Multi-Nube · Sin Repetición
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl">
            Plataformas Cloud
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 md:text-sm">
            Elige el proveedor de nube para ver sus certificaciones cargadas o importar nuevos bancos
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
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800/90 dark:bg-slate-900/70 dark:shadow-none">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Nubes con certificaciones
          </div>
          <div className="mt-0.5 text-xl font-black text-slate-900 dark:text-white">
            {totals.activeClouds}{' '}
            <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
              / {totals.totalClouds}
            </span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800/90 dark:bg-slate-900/70 dark:shadow-none">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Certificaciones cargadas
          </div>
          <div className="mt-0.5 text-xl font-black text-amber-600 dark:text-amber-400">
            {totals.totalCerts}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800/90 dark:bg-slate-900/70 dark:shadow-none">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Simulaciones completadas
          </div>
          <div className="mt-0.5 text-xl font-black text-emerald-600 dark:text-emerald-400">
            {totals.completedSimulations}
          </div>
        </div>
      </div>

      {/* Cloud Provider Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {groups.map(({ provider, certifications: certs }) => {
          const hasCerts = certs.length > 0;

          return (
            <button
              key={provider.id}
              type="button"
              onClick={() => onSelectProvider(provider.id)}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left transition-all active:scale-[0.99] ${
                hasCerts
                  ? 'border-slate-200 bg-white shadow-md hover:border-amber-500/60 dark:border-slate-700/90 dark:bg-slate-900/90 dark:shadow-lg'
                  : 'border-slate-200/80 bg-white/70 hover:border-slate-300 hover:bg-white dark:border-slate-800/80 dark:bg-slate-900/45 dark:hover:border-slate-700 dark:hover:bg-slate-900/70'
              }`}
            >
              {/* Top Accent Strip */}
              <div
                className="absolute inset-x-0 top-0 h-1"
                style={{
                  backgroundColor: provider.accentColor,
                  opacity: hasCerts ? 1 : 0.45,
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
                      hasCerts
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {hasCerts
                      ? `${certs.length} ${
                          certs.length === 1 ? 'certificación' : 'certificaciones'
                        }`
                      : 'Sin certificaciones'}
                  </span>
                </div>

                <h2 className="mt-4 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {provider.shortName}
                </h2>
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {provider.fullName}
                </div>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500">
                  {provider.tagline}
                </p>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-3.5 dark:border-slate-800/80">
                {hasCerts ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {certs.map((c) => (
                        <span
                          key={c.id}
                          className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
                        >
                          {c.code}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>
                        {certs.length}{' '}
                        {certs.length === 1
                          ? 'tipo de certificación'
                          : 'tipos de certificación'}
                      </span>
                      <span className="inline-flex items-center font-semibold text-amber-600 transition-transform group-hover:translate-x-0.5 dark:text-amber-400">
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
                          className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800/80 dark:text-slate-400"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Listo para cargar JSON</span>
                      <span className="inline-flex items-center font-semibold text-slate-700 group-hover:text-amber-600 dark:text-slate-300 dark:group-hover:text-amber-400">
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
        CertiPrep v1.3.0 · Roberto Cabrera — Itera Process
      </p>

      <ImportBankModal
        open={showImport}
        onClose={() => setShowImport(false)}
        onImport={onImportBank}
      />
    </div>
  );
}

import {
  Cloud,
  CloudOff,
  History,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { SyncStatus } from '../lib/githubSync';
import type { CertificationBank, QuestionLanguage } from '../types/exam';
import type { MainTab } from './BottomNav';
import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle, type ThemeMode } from './ThemeToggle';

interface SideNavProps {
  activeTab: MainTab;
  onChange: (tab: MainTab) => void;
  selectedCert?: CertificationBank;
  onOpenCert?: (cert: CertificationBank) => void;
  language: QuestionLanguage;
  onChangeLanguage: (lang: QuestionLanguage) => void;
  dualLanguage: boolean;
  onToggleDual: () => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  syncStatus: SyncStatus;
  onOpenSync: () => void;
}

export function SideNav({
  activeTab,
  onChange,
  selectedCert,
  onOpenCert,
  language,
  onChangeLanguage,
  dualLanguage,
  onToggleDual,
  theme,
  onChangeTheme,
  syncStatus,
  onOpenSync,
}: SideNavProps) {
  const items: { id: MainTab; label: string; icon: typeof Cloud }[] = [
    { id: 'clouds', label: 'Nubes', icon: Cloud },
    { id: 'history', label: 'Historial', icon: History },
  ];

  const syncLabel =
    syncStatus === 'syncing'
      ? 'Sincronizando...'
      : syncStatus === 'synced' || syncStatus === 'idle'
      ? 'Sync automática'
      : syncStatus === 'offline'
      ? 'Offline (pendiente)'
      : syncStatus === 'error'
      ? 'Error de Sync'
      : 'Activar Sync';

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white/95 px-4 py-6 dark:border-slate-800/90 dark:bg-slate-900/95 md:flex">
      {/* Brand */}
      <div className="flex items-center gap-3 px-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/20">
          <ShieldCheck className="h-6 w-6 stroke-[2.4]" />
        </div>
        <div>
          <div className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
            CertiPrep
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Simulador Profesional
          </div>
        </div>
      </div>

      {/* Nav Links */}
      <nav className="mt-8 flex-1 space-y-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? 'border border-amber-500/30 bg-amber-500/15 text-amber-700 dark:text-amber-400'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Certification Quick Jump */}
      {selectedCert && (
        <button
          type="button"
          onClick={() => onOpenCert?.(selectedCert)}
          className="mb-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/70 dark:hover:border-slate-700"
        >
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Certificación activa
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-950"
              style={{ backgroundColor: selectedCert.accentColor || '#FF9900' }}
            >
              {selectedCert.code}
            </span>
            <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
              {selectedCert.provider}
            </span>
          </div>
        </button>
      )}

      {/* Controls: Sync, Theme & Language */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={onOpenSync}
          className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/70 dark:hover:border-slate-700"
        >
          <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200">
            {syncStatus === 'syncing' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-500" />
            ) : syncStatus === 'offline' ? (
              <CloudOff className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  syncStatus === 'synced' || syncStatus === 'idle'
                    ? 'text-emerald-500'
                    : syncStatus === 'error'
                    ? 'text-rose-500'
                    : 'text-amber-500'
                }`}
              />
            )}
            {syncLabel}
          </span>
          <span
            className={`h-2 w-2 rounded-full ${
              syncStatus === 'synced' || syncStatus === 'idle'
                ? 'bg-emerald-500'
                : syncStatus === 'syncing'
                ? 'bg-amber-400 animate-pulse'
                : syncStatus === 'error'
                ? 'bg-rose-500'
                : 'bg-slate-400'
            }`}
          />
        </button>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/70">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Tema
          </span>
          <ThemeToggle theme={theme} onChange={onChangeTheme} />
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/70">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Idioma
          </span>
          <LanguageToggle
            language={language}
            onChange={onChangeLanguage}
            dualLanguage={dualLanguage}
            onToggleDual={onToggleDual}
            compact
          />
        </div>
      </div>

      <p className="mt-4 px-1 text-[11px] text-slate-500">
        Roberto Cabrera
      </p>
    </aside>
  );
}

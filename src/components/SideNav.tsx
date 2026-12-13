import { Cloud, History, ShieldCheck } from 'lucide-react';
import type { CertificationBank, QuestionLanguage } from '../types/exam';
import type { MainTab } from './BottomNav';
import { LanguageToggle } from './LanguageToggle';

interface SideNavProps {
  activeTab: MainTab;
  onChange: (tab: MainTab) => void;
  selectedCert?: CertificationBank;
  onOpenCert?: (cert: CertificationBank) => void;
  language: QuestionLanguage;
  onChangeLanguage: (lang: QuestionLanguage) => void;
}

export function SideNav({
  activeTab,
  onChange,
  selectedCert,
  onOpenCert,
  language,
  onChangeLanguage,
}: SideNavProps) {
  const items: { id: MainTab; label: string; icon: typeof Cloud }[] = [
    { id: 'clouds', label: 'Nubes', icon: Cloud },
    { id: 'history', label: 'Historial', icon: History },
  ];

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-800/90 bg-slate-900/95 px-4 py-6 md:flex">
      {/* Brand */}
      <div className="flex items-center gap-3 px-2">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/20">
          <ShieldCheck className="h-6 w-6 stroke-[2.4]" />
        </div>
        <div>
          <div className="text-base font-extrabold tracking-tight text-white">
            CertiPrep
          </div>
          <div className="text-[11px] text-slate-400">Simulador Profesional</div>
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
                  ? 'border border-amber-500/30 bg-amber-500/15 text-amber-400'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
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
          className="mb-4 w-full rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left transition hover:border-slate-700"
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
            <span className="truncate text-xs font-medium text-slate-200">
              {selectedCert.provider}
            </span>
          </div>
        </button>
      )}

      {/* Language Switch */}
      <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2">
        <span className="text-xs font-medium text-slate-400">Idioma</span>
        <LanguageToggle language={language} onChange={onChangeLanguage} compact />
      </div>

      <p className="mt-4 px-1 text-[11px] text-slate-500">
        Roberto Cabrera · Itera Process
      </p>
    </aside>
  );
}

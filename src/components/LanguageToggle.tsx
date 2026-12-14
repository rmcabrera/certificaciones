import { Globe, Languages } from 'lucide-react';
import type { QuestionLanguage } from '../types/exam';

interface LanguageToggleProps {
  language: QuestionLanguage;
  onChange: (lang: QuestionLanguage) => void;
  dualLanguage?: boolean;
  onToggleDual?: () => void;
  compact?: boolean;
}

export function LanguageToggle({
  language,
  onChange,
  dualLanguage = false,
  onToggleDual,
  compact = false,
}: LanguageToggleProps) {
  return (
    <div
      className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700/80 dark:bg-slate-900/90"
      role="group"
      aria-label="Idioma de preguntas"
    >
      {!compact && (
        <Globe
          className="ml-2 mr-1 h-3.5 w-3.5 text-slate-500 dark:text-slate-400"
          aria-hidden="true"
        />
      )}
      {(['es', 'en'] as const).map((lang) => {
        const active = language === lang;
        return (
          <button
            key={lang}
            type="button"
            onClick={() => onChange(lang)}
            className={`rounded-lg px-2 py-1 text-[11px] font-bold uppercase tracking-wide transition-colors ${
              active
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {lang}
          </button>
        );
      })}
      {onToggleDual && (
        <>
          <span
            className="mx-0.5 h-4 w-px bg-slate-300 dark:bg-slate-700"
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={onToggleDual}
            aria-pressed={dualLanguage}
            title="Mostrar traducción intercalada (ES + EN)"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold tracking-wide transition-colors ${
              dualLanguage
                ? 'bg-sky-500 text-white shadow-sm dark:text-slate-950'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Languages className="h-3 w-3" />
            <span>Dual</span>
          </button>
        </>
      )}
    </div>
  );
}

import { Moon, Sun } from 'lucide-react';

export type ThemeMode = 'dark' | 'light';

interface ThemeToggleProps {
  theme: ThemeMode;
  onChange: (theme: ThemeMode) => void;
  compact?: boolean;
}

export function ThemeToggle({
  theme,
  onChange,
  compact = false,
}: ThemeToggleProps) {
  if (compact) {
    const isDark = theme === 'dark';
    return (
      <button
        type="button"
        onClick={() => onChange(isDark ? 'light' : 'dark')}
        title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-amber-400 dark:hover:bg-slate-800"
      >
        {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
    );
  }

  return (
    <div
      className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700/80 dark:bg-slate-900/90"
      role="group"
      aria-label="Tema de color"
    >
      <button
        type="button"
        onClick={() => onChange('light')}
        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
          theme === 'light'
            ? 'bg-amber-500 text-slate-950 shadow-sm'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
        }`}
      >
        <Sun className="h-3 w-3" />
        Claro
      </button>
      <button
        type="button"
        onClick={() => onChange('dark')}
        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
          theme === 'dark'
            ? 'bg-amber-500 text-slate-950 shadow-sm'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
        }`}
      >
        <Moon className="h-3 w-3" />
        Oscuro
      </button>
    </div>
  );
}

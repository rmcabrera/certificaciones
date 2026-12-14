import { Cloud, History } from 'lucide-react';

export type MainTab = 'clouds' | 'history';

interface BottomNavProps {
  activeTab: MainTab;
  onChange: (tab: MainTab) => void;
}

export function BottomNav({ activeTab, onChange }: BottomNavProps) {
  const items: { id: MainTab; label: string; icon: typeof Cloud }[] = [
    { id: 'clouds', label: 'Nubes', icon: Cloud },
    { id: 'history', label: 'Historial', icon: History },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md safe-bottom dark:border-slate-800 dark:bg-slate-900/95 md:hidden">
      <div className="mx-auto flex max-w-lg items-center justify-around px-2 py-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-500 hover:text-slate-900 active:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:active:bg-slate-800/60'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

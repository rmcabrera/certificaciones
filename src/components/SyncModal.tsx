import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  KeyRound,
  Loader2,
  LogOut,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { SyncConfig, SyncStatus } from '../lib/githubSync';

interface SyncModalProps {
  open: boolean;
  config: SyncConfig | null;
  status: SyncStatus;
  errorMsg: string | null;
  onClose: () => void;
  onConnect: (token: string) => Promise<{ ok: boolean; error?: string }>;
  onDisconnect: () => void;
}

export function SyncModal({
  open,
  config,
  status,
  errorMsg,
  onClose,
  onConnect,
  onDisconnect,
}: SyncModalProps) {
  const [tokenInput, setTokenInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSubmitting(true);
    try {
      const res = await onConnect(tokenInput);
      if (!res.ok) {
        setLocalError(res.error ?? 'No se pudo conectar.');
      } else {
        setTokenInput('');
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Cloud className="h-4 w-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Sincronización Automática
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {config ? (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-50 p-3.5 dark:bg-emerald-500/10">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Conectado automáticamente como @{config.username ?? 'GitHub'}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-emerald-800/80 dark:text-emerald-200/80">
                Tu progreso, respuestas e historial se sincronizan en segundo plano
                entre tu celular, PC y Web usando un Gist privado.
              </p>
              {config.lastSyncedAt && (
                <div className="mt-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  Última sincronización:{' '}
                  {new Date(config.lastSyncedAt).toLocaleString('es-PE', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              )}
            </div>

            {status === 'offline' && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <CloudOff className="h-4 w-4 shrink-0" />
                <span>
                  Sin conexión ahora. Tus cambios se subirán automáticamente al volver internet.
                </span>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                onDisconnect();
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 py-2.5 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Desconectar este dispositivo
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-3 space-y-3.5">
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Pega tu <strong>Personal Access Token (Classic)</strong> de GitHub con permiso{' '}
              <code className="font-semibold text-amber-600 dark:text-amber-400">gist</code>{' '}
              una sola vez en cada dispositivo. A partir de ese momento todo se sincroniza
              automáticamente sin botones manuales.
            </p>

            <div>
              <label
                htmlFor="gh-token-input"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                GitHub Token (Classic · scope: gist)
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="gh-token-input"
                  type="password"
                  required
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="ghp_..."
                  autoComplete="off"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            {localError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{localError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !tokenInput.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Conectando y sincronizando...
                </>
              ) : (
                <>
                  <Cloud className="h-4 w-4" />
                  Activar sincronización automática
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

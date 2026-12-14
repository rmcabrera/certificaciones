import {
  AlertCircle,
  CheckCircle2,
  Download,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_CLOUD_PROVIDERS, getProviderMeta } from '../data/providers';
import { validateCertificationBank } from '../lib/storage';
import type { CertificationBank } from '../types/exam';

interface ImportBankModalProps {
  open: boolean;
  defaultProviderId?: string;
  onClose: () => void;
  onImport: (bank: CertificationBank) => Promise<void>;
}

export function ImportBankModal({
  open,
  defaultProviderId,
  onClose,
  onImport,
}: ImportBankModalProps) {
  const [targetProvider, setTargetProvider] = useState<string>(
    defaultProviderId ?? 'auto'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTargetProvider(defaultProviderId ?? 'auto');
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [open, defaultProviderId]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = validateCertificationBank(parsed);
      if (!res.valid || !res.bank) {
        setErrorMsg(res.error ?? 'Formato JSON inválido.');
        return;
      }

      const bank = { ...res.bank };
      if (targetProvider !== 'auto') {
        const meta = getProviderMeta(targetProvider);
        bank.provider = meta.shortName;
        if (!parsed.accentColor) {
          bank.accentColor = meta.accentColor;
        }
      }

      await onImport(bank);
      setSuccessMsg(
        `Banco "${bank.code}" (${bank.provider}) importado con ${bank.totalQuestions} preguntas.`
      );
      setTimeout(() => {
        onClose();
      }, 1100);
    } catch {
      setErrorMsg('No se pudo leer el archivo JSON. Verifica que sea un JSON válido.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const downloadTemplate = () => {
    const chosenMeta =
      targetProvider !== 'auto'
        ? getProviderMeta(targetProvider)
        : DEFAULT_CLOUD_PROVIDERS[1]; // Azure example if auto
    const sampleCode = chosenMeta.sampleCodes[0] ?? 'EXAM-101';
    const template = {
      id: `${chosenMeta.id}-${sampleCode.toLowerCase()}`,
      code: sampleCode,
      name: `${chosenMeta.fullName} (${sampleCode})`,
      provider: chosenMeta.shortName,
      level: 'Associate',
      questionsPerExam: 65,
      durationMinutes: 130,
      passingScore: 72,
      accentColor: chosenMeta.accentColor,
      questions: [
        {
          id: 'q-1',
          number: 1,
          prompt: `Ejemplo de pregunta para ${chosenMeta.shortName} ${sampleCode}...`,
          options: [
            { key: 'A', text: 'Primera alternativa' },
            { key: 'B', text: 'Segunda alternativa' },
            { key: 'C', text: 'Tercera alternativa' },
            { key: 'D', text: 'Cuarta alternativa' },
          ],
          correctAnswers: ['B'],
          selectCount: 1,
          explanation: 'Explicación detallada de la respuesta correcta.',
        },
      ],
    };

    const blob = new Blob([JSON.stringify(template, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plantilla-${chosenMeta.id}-certiprep.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Importar nuevo banco (JSON)
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Carga un archivo <code className="font-semibold text-amber-600 dark:text-amber-400">.json</code> generado con{' '}
          <code className="text-slate-800 dark:text-slate-200">scripts/parse_pdf_to_bank.py</code>. Se
          almacenará offline en tu dispositivo y generará sus simulaciones sin repetición.
        </p>

        {/* Target Cloud Selector */}
        <div className="mt-4">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Nube de destino
          </label>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
            <button
              type="button"
              onClick={() => setTargetProvider('auto')}
              className={`rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                targetProvider === 'auto'
                  ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Auto
            </button>
            {DEFAULT_CLOUD_PROVIDERS.map((p) => {
              const active = targetProvider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setTargetProvider(p.id)}
                  className={`rounded-xl border px-2 py-2 text-[11px] font-semibold transition ${
                    active
                      ? 'border-amber-500 bg-amber-500/15 text-slate-900 dark:text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {p.shortName.replace(' Cloud', '')}
                </button>
              );
            })}
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="mt-4 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-semibold text-slate-950 active:scale-[0.99]"
          >
            <Upload className="h-4 w-4" />
            Seleccionar archivo JSON
          </button>
          <button
            type="button"
            onClick={downloadTemplate}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Descargar plantilla de ejemplo (.json)
          </button>
        </div>
      </div>
    </div>
  );
}

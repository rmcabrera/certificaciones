import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { validateCertificationBank } from '../lib/storage';
import type { CertificationBank, CertificationCycle } from '../types/exam';

interface CertificationsViewProps {
  certifications: CertificationBank[];
  selectedId: string;
  cycles: Record<string, CertificationCycle>;
  onSelect: (id: string) => void;
  onImportBank: (bank: CertificationBank) => Promise<void>;
  onDeleteCustomBank: (id: string) => Promise<void>;
}

const SAMPLE_TEMPLATE = {
  id: 'aws-dva-c02',
  code: 'DVA-C02',
  name: 'AWS Certified Developer – Associate',
  provider: 'AWS',
  level: 'Associate',
  questionsPerExam: 65,
  durationMinutes: 130,
  passingScore: 72,
  accentColor: '#3B82F6',
  questions: [
    {
      id: 'q-1',
      number: 1,
      prompt: 'Ejemplo de pregunta para nuevo banco de certificación...',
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

export function CertificationsView({
  certifications,
  selectedId,
  cycles,
  onSelect,
  onImportBank,
  onDeleteCustomBank,
}: CertificationsViewProps) {
  const [showImport, setShowImport] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      await onImportBank(res.bank);
      setSuccessMsg(
        `Banco "${res.bank.code}" importado (${res.bank.totalQuestions} preguntas).`
      );
      setTimeout(() => {
        setShowImport(false);
        setSuccessMsg(null);
      }, 1200);
    } catch {
      setErrorMsg('No se pudo leer el archivo JSON. Verifica que sea un JSON válido.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_TEMPLATE, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plantilla-banco-certiprep.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-24">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            Certificaciones
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Elige tu examen o importa un nuevo banco de preguntas
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setSuccessMsg(null);
            setShowImport(true);
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 shadow-sm active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Importar
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {certifications.map((cert) => {
          const cycle = cycles[cert.id];
          const totalSims = cycle
            ? cycle.simulations.length
            : Math.ceil(cert.totalQuestions / (cert.questionsPerExam || 65));
          const completedSims = cycle
            ? cycle.simulations.filter((s) => s.status === 'completed').length
            : 0;
          const progressPct = totalSims > 0 ? Math.round((completedSims / totalSims) * 100) : 0;
          const isSelected = cert.id === selectedId;

          return (
            <div
              key={cert.id}
              className={`relative rounded-2xl border p-4 transition-all ${
                isSelected
                  ? 'border-amber-500/70 bg-slate-900 shadow-lg shadow-amber-500/5'
                  : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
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
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                      {cert.code}
                    </span>
                    {cert.availableLanguages?.includes('es') && (
                      <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                        EN / ES
                      </span>
                    )}
                    {!cert.isBuiltIn && (
                      <span className="rounded-md bg-sky-500/20 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                        Personalizado
                      </span>
                    )}
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" />
                </div>

                <h2 className="mt-2.5 text-base font-semibold leading-snug text-white">
                  {cert.name}
                </h2>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5 text-amber-400" />
                    {cert.totalQuestions} preguntas
                  </span>
                  <span>
                    {totalSims} simulaciones · {cert.questionsPerExam} preg.
                  </span>
                  <span>Aprobación: {cert.passingScore}%</span>
                </div>

                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">
                      Ciclo #{cycle?.cycleNumber ?? 1} · {completedSims}/{totalSims} completadas
                    </span>
                    <span className="font-semibold text-amber-400">{progressPct}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </button>

              {!cert.isBuiltIn && (
                <div className="mt-3 flex justify-end border-t border-slate-800 pt-2.5">
                  {confirmDeleteId === cert.id ? (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-rose-300">¿Eliminar banco?</span>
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
                        className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-300"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(cert.id)}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-400"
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

      {/* Footer credit */}
      <p className="pt-2 text-center text-[11px] text-slate-500">
        CertiPrep v1.0 · Roberto Cabrera — Itera Process
      </p>

      {/* Import Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Importar nuevo banco (JSON)
              </h3>
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Carga un archivo <code className="text-amber-400">.json</code> generado con{' '}
              <code className="text-slate-200">scripts/parse_pdf_to_bank.py</code> o siguiendo la
              plantilla estándar. Se guardará offline en tu dispositivo.
            </p>

            {errorMsg && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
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
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <Download className="h-4 w-4" />
                Descargar plantilla de ejemplo (.json)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

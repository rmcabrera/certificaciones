import { App as CapApp } from '@capacitor/app';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Grid,
  Info,
  Pause,
  Send,
  X,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getLocalizedQuestion } from '../lib/localization';
import { isAnswerCorrect } from '../lib/simulationEngine';
import type {
  CertificationBank,
  Question,
  QuestionLanguage,
  SimulationSlot,
} from '../types/exam';
import { BilingualText } from './BilingualText';
import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle, type ThemeMode } from './ThemeToggle';

interface ExamRunnerProps {
  bank: CertificationBank;
  slot: SimulationSlot;
  questionsById: Map<string, Question>;
  language: QuestionLanguage;
  onChangeLanguage: (lang: QuestionLanguage) => void;
  dualLanguage: boolean;
  onToggleDual: () => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onSaveProgress: (updated: SimulationSlot) => void;
  onPauseExit: (updated: SimulationSlot) => void;
  onFinish: (finalSlot: SimulationSlot) => void;
}

function formatTime(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ExamRunner({
  bank,
  slot,
  questionsById,
  language,
  onChangeLanguage,
  dualLanguage,
  onToggleDual,
  theme,
  onChangeTheme,
  onSaveProgress,
  onPauseExit,
  onFinish,
}: ExamRunnerProps) {
  const [currentIdx, setCurrentIdx] = useState(slot.currentQuestionIndex || 0);
  const [answers, setAnswers] = useState<Record<string, string[]>>(slot.answers || {});
  const [flaggedIds, setFlaggedIds] = useState<string[]>(slot.flaggedIds || []);
  const [checkedIds, setCheckedIds] = useState<string[]>(slot.checkedIds || []);
  const [remainingSeconds, setRemainingSeconds] = useState(slot.remainingSeconds);
  const [showGrid, setShowGrid] = useState(false);
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const [zoomImage, setZoomImage] = useState<string | null>(null);

  const currentQuestionId = slot.questionIds[currentIdx];
  const question = questionsById.get(currentQuestionId);

  const buildSnapshot = (overrides?: Partial<SimulationSlot>): SimulationSlot => ({
    ...slot,
    status: 'in_progress',
    currentQuestionIndex: currentIdx,
    answers,
    flaggedIds,
    checkedIds,
    remainingSeconds,
    ...overrides,
  });

  // Countdown timer in exam mode
  useEffect(() => {
    if (slot.mode !== 'exam') return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [slot.mode]);

  // Auto-submit if timer hits 0 in exam mode
  useEffect(() => {
    if (slot.mode === 'exam' && remainingSeconds === 0) {
      onFinish(buildSnapshot({ remainingSeconds: 0 }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds, slot.mode]);

  // Persist progress on changes
  useEffect(() => {
    onSaveProgress(buildSnapshot());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIdx, answers, flaggedIds, checkedIds]);

  // Keyboard shortcuts for Web / Tablet with keyboard
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showGrid || showFinishConfirm || zoomImage) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.key === 'ArrowLeft') {
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        setCurrentIdx((i) => Math.min(slot.questionIds.length - 1, i + 1));
      } else if (e.key.toLowerCase() === 'f' && question) {
        setFlaggedIds((prev) =>
          prev.includes(question.id)
            ? prev.filter((id) => id !== question.id)
            : [...prev, question.id]
        );
      } else if (e.key.toLowerCase() === 'l') {
        onChangeLanguage(language === 'es' ? 'en' : 'es');
      } else if (e.key.toLowerCase() === 'd') {
        onToggleDual();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showGrid,
    showFinishConfirm,
    zoomImage,
    slot.questionIds.length,
    question,
    language,
    onChangeLanguage,
    onToggleDual,
  ]);

  // Handle Android hardware back button safely
  useEffect(() => {
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    CapApp.addListener('backButton', () => {
      if (zoomImage) {
        setZoomImage(null);
      } else if (showGrid) {
        setShowGrid(false);
      } else if (showFinishConfirm) {
        setShowFinishConfirm(false);
      } else {
        onPauseExit(buildSnapshot());
      }
    })
      .then((h) => {
        listenerHandle = h;
      })
      .catch(() => {});

    return () => {
      listenerHandle?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomImage, showGrid, showFinishConfirm, currentIdx, answers, flaggedIds, remainingSeconds]);

  const answeredCount = useMemo(
    () => slot.questionIds.filter((id) => (answers[id]?.length ?? 0) > 0).length,
    [answers, slot.questionIds]
  );

  if (!question) {
    return (
      <div className="p-6 text-center text-sm text-rose-600 dark:text-rose-400">
        No se encontró la pregunta.
      </div>
    );
  }

  const localized = getLocalizedQuestion(question, language);
  const secondaryLoc = getLocalizedQuestion(
    question,
    language === 'es' ? 'en' : 'es'
  );
  const showDual =
    dualLanguage && localized.isTranslated && secondaryLoc.isTranslated;
  const selectedForCurrent = answers[question.id] ?? [];
  const isFlagged = flaggedIds.includes(question.id);
  const isCheckedInStudy = slot.mode === 'study' && checkedIds.includes(question.id);
  const isMulti = question.selectCount > 1;

  const toggleOption = (key: string) => {
    if (isCheckedInStudy) return;
    setAnswers((prev) => {
      const current = prev[question.id] ?? [];
      if (!isMulti) {
        return { ...prev, [question.id]: [key] };
      }
      if (current.includes(key)) {
        return { ...prev, [question.id]: current.filter((k) => k !== key) };
      }
      if (current.length >= question.selectCount) {
        return { ...prev, [question.id]: [...current.slice(1), key] };
      }
      return { ...prev, [question.id]: [...current, key] };
    });
  };

  const toggleFlag = () => {
    setFlaggedIds((prev) =>
      prev.includes(question.id)
        ? prev.filter((id) => id !== question.id)
        : [...prev, question.id]
    );
  };

  const verifyStudyQuestion = () => {
    if (!checkedIds.includes(question.id)) {
      setCheckedIds((prev) => [...prev, question.id]);
    }
  };

  const studyCorrect = isAnswerCorrect(selectedForCurrent, question.correctAnswers);

  const renderQuestionGridTiles = (onPick?: () => void) => (
    <div className="grid grid-cols-7 gap-1.5 lg:grid-cols-5">
      {slot.questionIds.map((qId, idx) => {
        const isAnswered = (answers[qId]?.length ?? 0) > 0;
        const flagged = flaggedIds.includes(qId);
        const isCurrent = idx === currentIdx;
        const isVerifiedInStudy =
          slot.mode === 'study' && checkedIds.includes(qId);

        let tileCls =
          'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700';

        if (isCurrent) {
          tileCls =
            'bg-amber-500 text-slate-950 ring-2 ring-amber-400 dark:ring-amber-300';
        } else if (isVerifiedInStudy) {
          const qItem = questionsById.get(qId);
          const ok = qItem
            ? isAnswerCorrect(answers[qId], qItem.correctAnswers)
            : false;
          tileCls = ok
            ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
            : 'border border-rose-500/50 bg-rose-500/15 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300';
        } else if (isAnswered) {
          tileCls =
            slot.mode === 'study'
              ? 'border border-sky-500/40 bg-sky-500/15 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300'
              : 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
        }

        return (
          <button
            key={qId}
            type="button"
            onClick={() => {
              setCurrentIdx(idx);
              onPick?.();
            }}
            className={`relative flex h-9 items-center justify-center rounded-xl text-xs font-bold transition ${tileCls}`}
          >
            {idx + 1}
            {flagged && (
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400" />
            )}
          </button>
        );
      })}
    </div>
  );

  const renderGridLegend = () => (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-slate-100 pt-2.5 text-[10px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
      {slot.mode === 'study' ? (
        <>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400" /> Correcta
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-500 dark:bg-rose-400" /> Incorrecta
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> Marcada
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" /> Pendiente
          </span>
        </>
      ) : (
        <>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400" /> Respondida
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-amber-400" /> Marcada
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" /> Pendiente
          </span>
        </>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md safe-top dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 md:px-6">
          <button
            type="button"
            onClick={() => onPauseExit(buildSnapshot())}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Pause className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Pausar</span>
          </button>

          <div className="min-w-0 text-center">
            <div className="truncate text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              {bank.code} · Simulación {slot.index}
            </div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              Pregunta {currentIdx + 1} / {slot.questionIds.length}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Live Theme & EN|ES|Dual Switches */}
            <ThemeToggle theme={theme} onChange={onChangeTheme} compact />
            <LanguageToggle
              language={language}
              onChange={onChangeLanguage}
              dualLanguage={dualLanguage}
              onToggleDual={onToggleDual}
              compact
            />

            {slot.mode === 'exam' ? (
              <div
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-mono text-xs font-bold ${
                  remainingSeconds < 300
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatTime(remainingSeconds)}
              </div>
            ) : (
              <span className="hidden rounded-xl bg-sky-50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 sm:inline-flex">
                Estudio
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 px-4 py-4 pb-28 md:px-6 lg:py-6 lg:pb-8">
        <main className="min-w-0 flex-1 space-y-4">
          {language !== 'en' && !localized.isTranslated && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
              <Info className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
              <span>
                Este banco no incluye traducción al español; mostrando pregunta original en inglés.
              </span>
            </div>
          )}

          {/* Question Meta Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Banco #{question.number}
              </span>
              {isMulti && (
                <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  {language === 'es'
                    ? `Selecciona ${question.selectCount} opciones`
                    : `Choose ${question.selectCount} options`}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={toggleFlag}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                isFlagged
                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  : 'bg-slate-200/70 text-slate-600 hover:text-slate-900 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Flag className={`h-3.5 w-3.5 ${isFlagged ? 'fill-current' : ''}`} />
              {isFlagged ? 'Marcada' : 'Marcar'}
            </button>
          </div>

          {/* Prompt */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800/80 dark:bg-slate-900/40 dark:shadow-none md:p-5">
            <BilingualText
              primary={localized.prompt}
              secondary={secondaryLoc.prompt}
              enabled={showDual}
              className="text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 md:text-base"
            />
          </div>

          {/* Images (if any) */}
          {question.images && question.images.length > 0 && (
            <div className="space-y-2">
              {question.images.map((imgSrc, i) => (
                <button
                  key={imgSrc}
                  type="button"
                  onClick={() => setZoomImage(`./${imgSrc}`)}
                  className="group relative block w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-700"
                >
                  <img
                    src={`./${imgSrc}`}
                    alt={`Imagen ${i + 1} de la pregunta ${question.number}`}
                    className="mx-auto max-h-72 w-auto object-contain"
                  />
                  <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-slate-900/85 px-2 py-1 text-[10px] font-medium text-white">
                    <ZoomIn className="h-3 w-3" />
                    Ampliar
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Options */}
          <div className="space-y-2.5 pt-1">
            {localized.options.map((opt, optIdx) => {
              const secOpt = secondaryLoc.options[optIdx];
              const isSelected = selectedForCurrent.includes(opt.key);
              const isCorrectOpt = question.correctAnswers.includes(opt.key);

              let cardStyle =
                'border-slate-200 bg-white text-slate-800 hover:border-slate-300 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:shadow-none dark:hover:border-slate-700';
              let badgeStyle =
                'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

              if (isCheckedInStudy) {
                if (isCorrectOpt) {
                  cardStyle =
                    'border-emerald-500/70 bg-emerald-50 text-emerald-950 dark:bg-emerald-500/15 dark:text-emerald-100';
                  badgeStyle = 'bg-emerald-500 text-white dark:text-slate-950';
                } else if (isSelected && !isCorrectOpt) {
                  cardStyle =
                    'border-rose-500/70 bg-rose-50 text-rose-950 dark:bg-rose-500/15 dark:text-rose-100';
                  badgeStyle = 'bg-rose-500 text-white';
                }
              } else if (isSelected) {
                cardStyle =
                  'border-amber-500 bg-amber-50 text-slate-950 dark:bg-amber-500/15 dark:text-white';
                badgeStyle = 'bg-amber-500 text-slate-950';
              }

              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => toggleOption(opt.key)}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-all active:scale-[0.99] md:p-4 ${cardStyle}`}
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${badgeStyle}`}
                  >
                    {opt.key}
                  </span>
                  <span className="flex-1 text-sm leading-relaxed md:text-[15px]">
                    <BilingualText
                      primary={opt.text}
                      secondary={secOpt?.text}
                      enabled={showDual}
                      spacing="tight"
                    />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Study Mode Verify + Explanation */}
          {slot.mode === 'study' && !isCheckedInStudy && (
            <button
              type="button"
              disabled={selectedForCurrent.length === 0}
              onClick={verifyStudyQuestion}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-3 text-sm font-bold text-white disabled:opacity-40 dark:text-slate-950"
            >
              <CheckCircle2 className="h-4 w-4" />
              Verificar respuesta
            </button>
          )}

          {isCheckedInStudy && (
            <div
              className={`rounded-2xl border p-4 ${
                studyCorrect
                  ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10'
                  : 'border-rose-500/40 bg-rose-50 dark:bg-rose-500/10'
              }`}
            >
              <div
                className={`text-sm font-bold ${
                  studyCorrect
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {studyCorrect
                  ? '¡Respuesta correcta!'
                  : `Incorrecta · Respuesta(s): ${question.correctAnswers.join(', ')}`}
              </div>
              {localized.explanation ? (
                <div className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200 md:text-sm">
                  <BilingualText
                    primary={localized.explanation}
                    secondary={secondaryLoc.explanation}
                    enabled={showDual}
                  />
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Esta pregunta no incluye explicación adicional en el banco fuente.
                </p>
              )}
            </div>
          )}

          {/* Desktop Prev/Next Bar */}
          <div className="hidden items-center justify-between pt-2 lg:flex">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </button>
            <span className="text-[11px] text-slate-500">
              Atajos: ← / → navegar · F marcar · L idioma · D dual
            </span>
            {currentIdx < slot.questionIds.length - 1 ? (
              <button
                type="button"
                onClick={() =>
                  setCurrentIdx((i) => Math.min(slot.questionIds.length - 1, i + 1))
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                Siguiente
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowFinishConfirm(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <Send className="h-3.5 w-3.5" />
                Finalizar Examen
              </button>
            )}
          </div>
        </main>

        {/* Desktop Sticky Navigator Sidebar */}
        <aside className="hidden w-72 shrink-0 lg:block">
          <div className="sticky top-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-none">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Mapa de preguntas
              </h3>
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                {answeredCount}/{slot.questionIds.length}
              </span>
            </div>

            <div className="max-h-[54vh] overflow-y-auto pr-1">
              {renderQuestionGridTiles()}
            </div>

            {renderGridLegend()}

            <button
              type="button"
              onClick={() => setShowFinishConfirm(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Send className="h-3.5 w-3.5" />
              Finalizar y Calificar
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile / Tablet Bottom Action Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur-md safe-bottom dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3 py-2.5">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </button>

          <button
            type="button"
            onClick={() => setShowGrid(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Grid className="h-4 w-4 text-amber-500 dark:text-amber-400" />
            {answeredCount}/{slot.questionIds.length}
          </button>

          {currentIdx < slot.questionIds.length - 1 ? (
            <button
              type="button"
              onClick={() =>
                setCurrentIdx((i) => Math.min(slot.questionIds.length - 1, i + 1))
              }
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 active:scale-95"
            >
              Siguiente
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowFinishConfirm(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 active:scale-95"
            >
              <Send className="h-3.5 w-3.5" />
              Finalizar
            </button>
          )}
        </div>
      </footer>

      {/* Mobile Question Grid Drawer */}
      {showGrid && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60 backdrop-blur-sm lg:hidden">
          <div className="max-h-[82vh] w-full rounded-t-3xl border-t border-slate-200 bg-white p-4 safe-bottom dark:border-slate-800 dark:bg-slate-900">
            <div className="mx-auto max-w-lg">
              <div className="flex items-center justify-between pb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Mapa de preguntas ({answeredCount}/{slot.questionIds.length} respondidas)
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGrid(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="max-h-[52vh] overflow-y-auto py-1">
                {renderQuestionGridTiles(() => setShowGrid(false))}
              </div>

              <div className="mt-2">{renderGridLegend()}</div>

              <button
                type="button"
                onClick={() => {
                  setShowGrid(false);
                  setShowFinishConfirm(true);
                }}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950"
              >
                <Send className="h-4 w-4" />
                Finalizar y Calificar Examen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Finish Confirmation */}
      {showFinishConfirm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              ¿Finalizar simulación?
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Has respondido <strong>{answeredCount}</strong> de{' '}
              <strong>{slot.questionIds.length}</strong> preguntas
              {flaggedIds.length > 0 && ` (${flaggedIds.length} marcadas)`}.
              {answeredCount < slot.questionIds.length &&
                ' Las preguntas sin responder contarán como incorrectas.'}
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowFinishConfirm(false)}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-100 py-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Seguir revisando
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowFinishConfirm(false);
                  onFinish(buildSnapshot());
                }}
                className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950"
              >
                Calificar ahora
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Zoom Modal */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3"
          onClick={() => setZoomImage(null)}
        >
          <button
            type="button"
            onClick={() => setZoomImage(null)}
            className="absolute right-4 top-4 rounded-full bg-slate-800 p-2 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={zoomImage}
            alt="Vista ampliada"
            className="max-h-[88vh] max-w-full rounded-lg bg-white object-contain p-2"
          />
        </div>
      )}
    </div>
  );
}

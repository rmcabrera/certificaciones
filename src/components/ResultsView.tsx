import { ArrowLeft, Award, CheckCircle2, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { gradeSimulation, isAnswerCorrect } from '../lib/simulationEngine';
import type { CertificationBank, Question } from '../types/exam';

interface ResultsViewProps {
  bank: CertificationBank;
  simulationIndex: number;
  questionIds: string[];
  answers: Record<string, string[]>;
  flaggedIds: string[];
  questionsById: Map<string, Question>;
  onBack: () => void;
}

type ReviewFilter = 'all' | 'incorrect' | 'correct' | 'flagged';

export function ResultsView({
  bank,
  simulationIndex,
  questionIds,
  answers,
  flaggedIds,
  questionsById,
  onBack,
}: ResultsViewProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all');

  const grade = useMemo(
    () => gradeSimulation(questionIds, answers, questionsById, bank.passingScore),
    [questionIds, answers, questionsById, bank.passingScore]
  );

  const items = useMemo(() => {
    return questionIds
      .map((qId, idx) => {
        const q = questionsById.get(qId);
        if (!q) return null;
        const userAns = answers[qId] ?? [];
        const correct = isAnswerCorrect(userAns, q.correctAnswers);
        const flagged = flaggedIds.includes(qId);
        return { idx: idx + 1, q, userAns, correct, flagged };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .filter((item) => {
        if (filter === 'incorrect') return !item.correct;
        if (filter === 'correct') return item.correct;
        if (filter === 'flagged') return item.flagged;
        return true;
      });
  }, [questionIds, questionsById, answers, flaggedIds, filter]);

  return (
    <div className="space-y-4 pb-16">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver
        </button>
        <span className="text-xs font-semibold text-slate-400">
          {bank.code} · Simulación {simulationIndex}
        </span>
      </div>

      {/* Score Summary */}
      <div
        className={`rounded-2xl border p-5 text-center ${
          grade.passed
            ? 'border-emerald-500/40 bg-emerald-500/10'
            : 'border-rose-500/40 bg-rose-500/10'
        }`}
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950/60">
          <Award
            className={`h-7 w-7 ${grade.passed ? 'text-emerald-400' : 'text-rose-400'}`}
          />
        </div>
        <div
          className={`mt-2 text-lg font-extrabold tracking-wide ${
            grade.passed ? 'text-emerald-300' : 'text-rose-300'
          }`}
        >
          {grade.passed ? 'APROBADO' : 'NO APROBADO'}
        </div>
        <div className="mt-1 text-3xl font-black text-white">
          {grade.scorePercent}%
        </div>
        <div className="text-xs text-slate-300">
          Puntaje estimado: <strong>{grade.scaledScore}</strong> / 1000 (Mínimo{' '}
          {bank.passingScore}%)
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
          <div className="rounded-xl bg-slate-950/60 p-2">
            <div className="font-bold text-emerald-400">{grade.correctCount}</div>
            <div className="text-[10px] text-slate-400">Correctas</div>
          </div>
          <div className="rounded-xl bg-slate-950/60 p-2">
            <div className="font-bold text-rose-400">
              {grade.totalCount - grade.correctCount}
            </div>
            <div className="text-[10px] text-slate-400">Incorrectas</div>
          </div>
          <div className="rounded-xl bg-slate-950/60 p-2">
            <div className="font-bold text-slate-300">{grade.unansweredCount}</div>
            <div className="text-[10px] text-slate-400">Sin responder</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', 'Todas'],
            ['incorrect', 'Incorrectas'],
            ['correct', 'Correctas'],
            ['flagged', 'Marcadas'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              filter === id
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 border border-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Question Review Cards */}
      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 text-center text-xs text-slate-400">
            No hay preguntas en este filtro.
          </div>
        ) : (
          items.map(({ idx, q, userAns, correct }) => (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-400">
                  Pregunta {idx} (Banco #{q.number})
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                    correct
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {correct ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  {correct ? 'Correcta' : 'Incorrecta'}
                </span>
              </div>

              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-100">
                {q.prompt}
              </p>

              {q.images && q.images.length > 0 && (
                <div className="space-y-1.5">
                  {q.images.map((src) => (
                    <img
                      key={src}
                      src={`./${src}`}
                      alt="Imagen de pregunta"
                      className="max-h-48 rounded-lg bg-white p-1 object-contain"
                    />
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                {q.options.map((opt) => {
                  const isCorrectOpt = q.correctAnswers.includes(opt.key);
                  const isUserOpt = userAns.includes(opt.key);
                  let cls = 'border-slate-800 bg-slate-950/60 text-slate-300';
                  if (isCorrectOpt) {
                    cls = 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200';
                  } else if (isUserOpt && !isCorrectOpt) {
                    cls = 'border-rose-500/60 bg-rose-500/15 text-rose-200';
                  }
                  return (
                    <div
                      key={opt.key}
                      className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs ${cls}`}
                    >
                      <span className="font-bold">{opt.key}.</span>
                      <span className="flex-1">{opt.text}</span>
                    </div>
                  );
                })}
              </div>

              {q.explanation && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="text-[11px] font-bold uppercase text-amber-400">
                    Explicación
                  </div>
                  <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                    {q.explanation}
                  </p>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

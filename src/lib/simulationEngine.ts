import type {
  CertificationBank,
  CertificationCycle,
  Question,
  SimulationSlot,
} from '../types/exam';

/**
 * Unbiased Fisher-Yates shuffle returning a new array.
 */
export function fisherYatesShuffle<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Creates a new cycle of disjoint (non-repeating) simulations covering 100%
 * of the questions in the certification bank.
 *
 * Example: 975 questions / 65 per exam = 15 simulations of 65.
 * Example: 966 questions / 65 per exam = 14 simulations of 65 + 1 of 56 = 15 simulations.
 */
export function createCycle(
  bank: CertificationBank,
  cycleNumber: number,
  questionsPerExam = bank.questionsPerExam || 65,
  rng: () => number = Math.random
): CertificationCycle {
  const uniqueIds = Array.from(new Set(bank.questions.map((q) => q.id)));
  const shuffled = fisherYatesShuffle(uniqueIds, rng);
  const perExam = Math.max(1, questionsPerExam);
  const baseDuration = bank.durationMinutes || 130;

  const simulations: SimulationSlot[] = [];
  for (let offset = 0, idx = 1; offset < shuffled.length; offset += perExam, idx++) {
    const slice = shuffled.slice(offset, offset + perExam);
    const proportionalDuration = Math.max(
      1,
      Math.round((slice.length / perExam) * baseDuration)
    );
    simulations.push({
      index: idx,
      questionIds: slice,
      durationMinutes: proportionalDuration,
      status: 'pending',
      mode: 'exam',
      currentQuestionIndex: 0,
      answers: {},
      flaggedIds: [],
      checkedIds: [],
      remainingSeconds: proportionalDuration * 60,
    });
  }

  return {
    certificationId: bank.id,
    cycleNumber,
    createdAt: new Date().toISOString(),
    questionsPerExam: perExam,
    totalQuestions: uniqueIds.length,
    simulations,
  };
}

/**
 * Verifies that no question ID appears in more than one simulation within a cycle.
 */
export function verifyNoOverlap(cycle: CertificationCycle): boolean {
  const seen = new Set<string>();
  for (const sim of cycle.simulations) {
    for (const qId of sim.questionIds) {
      if (seen.has(qId)) {
        return false;
      }
      seen.add(qId);
    }
  }
  return true;
}

export function isAnswerCorrect(
  selected: readonly string[] | undefined,
  correct: readonly string[]
): boolean {
  if (!selected || selected.length !== correct.length) {
    return false;
  }
  const selectedSet = new Set(selected);
  if (selectedSet.size !== correct.length) {
    return false;
  }
  return correct.every((ans) => selectedSet.has(ans));
}

export interface GradeResult {
  correctCount: number;
  totalCount: number;
  unansweredCount: number;
  scorePercent: number;
  scaledScore: number; // AWS-style 100 - 1000
  passed: boolean;
}

export function gradeSimulation(
  questionIds: readonly string[],
  answers: Record<string, string[]>,
  questionsById: Map<string, Question>,
  passingScorePercent: number
): GradeResult {
  let correctCount = 0;
  let unansweredCount = 0;

  for (const qId of questionIds) {
    const q = questionsById.get(qId);
    const userAns = answers[qId];
    if (!userAns || userAns.length === 0) {
      unansweredCount++;
      continue;
    }
    if (q && isAnswerCorrect(userAns, q.correctAnswers)) {
      correctCount++;
    }
  }

  const totalCount = questionIds.length;
  const scorePercent =
    totalCount > 0 ? Math.round((correctCount / totalCount) * 1000) / 10 : 0;
  // AWS scaled score runs from 100 to 1000 (linear mapping)
  const scaledScore =
    totalCount > 0 ? Math.round(100 + (correctCount / totalCount) * 900) : 100;
  const passed = scorePercent >= passingScorePercent;

  return {
    correctCount,
    totalCount,
    unansweredCount,
    scorePercent,
    scaledScore,
    passed,
  };
}

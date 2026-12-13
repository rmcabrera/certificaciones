import { describe, expect, it } from 'vitest';
import { getBuiltInCertifications } from '../data/certifications/registry';
import saaC03 from '../data/certifications/saa-c03.json';
import type { CertificationBank } from '../types/exam';
import { getLocalizedQuestion } from './localization';
import {
  createCycle,
  gradeSimulation,
  isAnswerCorrect,
  verifyNoOverlap,
} from './simulationEngine';

function makeDummyBank(count: number, questionsPerExam = 65): CertificationBank {
  return {
    id: 'test-bank',
    code: 'TEST-01',
    name: 'Test Certification',
    provider: 'AWS',
    level: 'Associate',
    questionsPerExam,
    durationMinutes: 130,
    passingScore: 72,
    accentColor: '#FF9900',
    totalQuestions: count,
    questions: Array.from({ length: count }, (_, i) => ({
      id: `q-${i + 1}`,
      number: i + 1,
      prompt: `Question ${i + 1}`,
      options: [
        { key: 'A', text: 'Option A' },
        { key: 'B', text: 'Option B' },
        { key: 'C', text: 'Option C' },
        { key: 'D', text: 'Option D' },
      ],
      correctAnswers: i % 5 === 0 ? ['A', 'C'] : ['B'],
      selectCount: i % 5 === 0 ? 2 : 1,
    })),
  };
}

describe('simulationEngine', () => {
  it('partitions 975 questions into 15 disjoint simulations of 65 with 0% overlap', () => {
    const bank = makeDummyBank(975, 65);
    const cycle = createCycle(bank, 1, 65);

    expect(cycle.simulations).toHaveLength(15);
    expect(cycle.simulations.every((s) => s.questionIds.length === 65)).toBe(true);
    expect(verifyNoOverlap(cycle)).toBe(true);

    const allIds = new Set(cycle.simulations.flatMap((s) => s.questionIds));
    expect(allIds.size).toBe(975);
  });

  it('handles non-multiple banks (966 questions -> 14x65 + 1x56) without duplicates', () => {
    const bank = makeDummyBank(966, 65);
    const cycle = createCycle(bank, 1, 65);

    expect(cycle.simulations).toHaveLength(15);
    expect(cycle.simulations.slice(0, 14).every((s) => s.questionIds.length === 65)).toBe(true);
    expect(cycle.simulations[14].questionIds.length).toBe(56);
    expect(verifyNoOverlap(cycle)).toBe(true);

    const allIds = new Set(cycle.simulations.flatMap((s) => s.questionIds));
    expect(allIds.size).toBe(966);
  });

  it('grades single-select and multi-select questions accurately', () => {
    expect(isAnswerCorrect(['B'], ['B'])).toBe(true);
    expect(isAnswerCorrect(['A'], ['B'])).toBe(false);
    expect(isAnswerCorrect(['C', 'A'], ['A', 'C'])).toBe(true);
    expect(isAnswerCorrect(['A'], ['A', 'C'])).toBe(false);

    const bank = makeDummyBank(10, 10);
    const byId = new Map(bank.questions.map((q) => [q.id, q]));
    const answers: Record<string, string[]> = {};
    for (const q of bank.questions) {
      answers[q.id] = [...q.correctAnswers];
    }
    answers['q-2'] = ['D'];
    const result = gradeSimulation(
      bank.questions.map((q) => q.id),
      answers,
      byId,
      72
    );
    expect(result.correctCount).toBe(9);
    expect(result.totalCount).toBe(10);
    expect(result.scorePercent).toBe(90);
    expect(result.passed).toBe(true);
  });

  it('generates strictly disjoint simulations covering all 983 questions from SAA-C03.json', () => {
    const bank = saaC03 as CertificationBank;
    expect(bank.questions.length).toBeGreaterThanOrEqual(980);

    const cycle = createCycle(bank, 1, 65);
    expect(verifyNoOverlap(cycle)).toBe(true);

    const covered = new Set(cycle.simulations.flatMap((s) => s.questionIds));
    expect(covered.size).toBe(bank.questions.length);
    expect(cycle.simulations).toHaveLength(Math.ceil(bank.questions.length / 65));
  });

  it('loads EN and ES translations for all 966 SAA-C03 questions preserving option keys', () => {
    const certs = getBuiltInCertifications();
    const saa = certs.find((c) => c.id === 'aws-saa-c03');
    expect(saa).toBeDefined();
    expect(saa?.availableLanguages).toContain('en');
    expect(saa?.availableLanguages).toContain('es');

    for (const q of saa!.questions) {
      const en = getLocalizedQuestion(q, 'en');
      const es = getLocalizedQuestion(q, 'es');
      expect(es.isTranslated).toBe(true);
      expect(es.prompt.trim().length).toBeGreaterThan(0);
      expect(es.options.map((o) => o.key)).toEqual(en.options.map((o) => o.key));
    }
  });
});

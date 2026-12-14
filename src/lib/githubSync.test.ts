import { describe, expect, it } from 'vitest';
import type { AttemptHistoryEntry, CertificationCycle } from '../types/exam';
import { mergeSyncPayloads, type SyncPayload } from './githubSync';

function makeCycle(
  cycleNumber: number,
  seedOffset: number,
  sim1Status: 'pending' | 'in_progress' | 'completed' = 'pending',
  sim2Status: 'pending' | 'in_progress' | 'completed' = 'pending',
  sim1UpdatedAt?: string,
  sim2UpdatedAt?: string
): CertificationCycle {
  return {
    certificationId: 'aws-saa-c03',
    cycleNumber,
    createdAt: '2026-12-14T10:00:00.000Z',
    questionsPerExam: 2,
    totalQuestions: 4,
    simulations: [
      {
        index: 1,
        questionIds: [`q-${1 + seedOffset}`, `q-${2 + seedOffset}`],
        durationMinutes: 130,
        status: sim1Status,
        mode: 'exam',
        currentQuestionIndex: sim1Status === 'in_progress' ? 1 : 0,
        answers:
          sim1Status === 'pending'
            ? {}
            : { [`q-${1 + seedOffset}`]: ['A'] },
        flaggedIds: [],
        checkedIds: [],
        remainingSeconds: 7000,
        updatedAt: sim1UpdatedAt,
      },
      {
        index: 2,
        questionIds: [`q-${3 + seedOffset}`, `q-${4 + seedOffset}`],
        durationMinutes: 130,
        status: sim2Status,
        mode: 'exam',
        currentQuestionIndex: 0,
        answers:
          sim2Status === 'pending'
            ? {}
            : { [`q-${3 + seedOffset}`]: ['B'] },
        flaggedIds: [],
        checkedIds: [],
        remainingSeconds: 7000,
        updatedAt: sim2UpdatedAt,
      },
    ],
  };
}

function makeHistory(id: string, completedAt: string): AttemptHistoryEntry {
  return {
    id,
    certificationId: 'aws-saa-c03',
    certificationCode: 'SAA-C03',
    certificationName: 'AWS SAA-C03',
    cycleNumber: 1,
    simulationIndex: 1,
    mode: 'exam',
    correctCount: 55,
    totalCount: 65,
    scorePercent: 84.6,
    scaledScore: 862,
    passed: true,
    completedAt,
    questionIds: ['q-1'],
    answers: { 'q-1': ['A'] },
    flaggedIds: [],
  };
}

describe('githubSync mergeSyncPayloads', () => {
  it('adopts remote active cycle on a fresh device with different empty shuffle', () => {
    const freshLocal: SyncPayload = {
      version: 1,
      updatedAt: '2026-12-14T12:00:00.000Z',
      cycles: { 'aws-saa-c03': makeCycle(1, 100, 'pending', 'pending') },
      history: [],
      customBanks: [],
    };
    const activeRemote: SyncPayload = {
      version: 1,
      updatedAt: '2026-12-14T11:00:00.000Z',
      cycles: {
        'aws-saa-c03': makeCycle(
          1,
          0,
          'completed',
          'pending',
          '2026-12-14T11:00:00.000Z'
        ),
      },
      history: [makeHistory('h-1', '2026-12-14T11:00:00.000Z')],
      customBanks: [],
    };

    const { merged, localChanged, remoteNeedsUpdate } = mergeSyncPayloads(
      freshLocal,
      activeRemote
    );

    expect(localChanged).toBe(true);
    expect(remoteNeedsUpdate).toBe(false);
    expect(merged.cycles['aws-saa-c03'].simulations[0].status).toBe('completed');
    expect(merged.cycles['aws-saa-c03'].simulations[0].questionIds[0]).toBe('q-1');
    expect(merged.history).toHaveLength(1);
  });

  it('merges concurrent progress on different simulations without data loss', () => {
    const phoneLocal: SyncPayload = {
      version: 1,
      updatedAt: '2026-12-14T12:05:00.000Z',
      cycles: {
        'aws-saa-c03': makeCycle(
          1,
          0,
          'completed',
          'pending',
          '2026-12-14T12:05:00.000Z'
        ),
      },
      history: [makeHistory('h-phone', '2026-12-14T12:05:00.000Z')],
      customBanks: [],
    };
    const webRemote: SyncPayload = {
      version: 1,
      updatedAt: '2026-12-14T12:10:00.000Z',
      cycles: {
        'aws-saa-c03': makeCycle(
          1,
          0,
          'pending',
          'in_progress',
          undefined,
          '2026-12-14T12:10:00.000Z'
        ),
      },
      history: [makeHistory('h-web', '2026-12-14T11:00:00.000Z')],
      customBanks: [],
    };

    const { merged, localChanged, remoteNeedsUpdate } = mergeSyncPayloads(
      phoneLocal,
      webRemote
    );

    expect(localChanged).toBe(true);
    expect(remoteNeedsUpdate).toBe(true);
    expect(merged.cycles['aws-saa-c03'].simulations[0].status).toBe('completed');
    expect(merged.cycles['aws-saa-c03'].simulations[1].status).toBe('in_progress');
    expect(merged.history.map((h) => h.id)).toEqual(['h-phone', 'h-web']);
  });

  it('prefers higher cycleNumber when a new cycle was started', () => {
    const local: SyncPayload = {
      version: 1,
      updatedAt: '2026-12-14T12:00:00.000Z',
      cycles: { 'aws-saa-c03': makeCycle(1, 0, 'completed', 'completed') },
      history: [],
      customBanks: [],
    };
    const remote: SyncPayload = {
      version: 1,
      updatedAt: '2026-12-14T13:00:00.000Z',
      cycles: { 'aws-saa-c03': makeCycle(2, 10, 'pending', 'pending') },
      history: [],
      customBanks: [],
    };

    const { merged, localChanged } = mergeSyncPayloads(local, remote);
    expect(localChanged).toBe(true);
    expect(merged.cycles['aws-saa-c03'].cycleNumber).toBe(2);
  });
});

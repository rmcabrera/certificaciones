import { StatusBar, Style } from '@capacitor/status-bar';
import { useEffect, useMemo, useState } from 'react';
import { BottomNav, type MainTab } from './components/BottomNav';
import { CertificationsView } from './components/CertificationsView';
import { ExamRunner } from './components/ExamRunner';
import { HistoryView } from './components/HistoryView';
import { ResultsView } from './components/ResultsView';
import { SimulationsView } from './components/SimulationsView';
import { getBuiltInCertifications } from './data/certifications/registry';
import { createCycle, gradeSimulation } from './lib/simulationEngine';
import {
  addHistoryEntry,
  deleteCustomBank,
  loadCustomBanks,
  loadCycles,
  loadHistory,
  saveCustomBank,
  saveCycle,
} from './lib/storage';
import type {
  AttemptHistoryEntry,
  CertificationBank,
  CertificationCycle,
  Question,
  SimulationMode,
  SimulationSlot,
} from './types/exam';

type ActiveScreen =
  | { type: 'tabs' }
  | { type: 'exam'; certId: string; simIndex: number }
  | {
      type: 'results';
      certId: string;
      simIndex: number;
      questionIds: string[];
      answers: Record<string, string[]>;
      flaggedIds: string[];
    };

export function App() {
  const builtIn = useMemo(() => getBuiltInCertifications(), []);
  const [customBanks, setCustomBanks] = useState<CertificationBank[]>([]);
  const [cycles, setCycles] = useState<Record<string, CertificationCycle>>({});
  const [history, setHistory] = useState<AttemptHistoryEntry[]>([]);
  const [selectedCertId, setSelectedCertId] = useState<string>(
    builtIn[0]?.id ?? ''
  );
  const [activeTab, setActiveTab] = useState<MainTab>('certifications');
  const [screen, setScreen] = useState<ActiveScreen>({ type: 'tabs' });
  const [ready, setReady] = useState(false);

  const certifications = useMemo(
    () => [...builtIn, ...customBanks],
    [builtIn, customBanks]
  );

  // Configure Android status bar cleanly on mount
  useEffect(() => {
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({ color: '#0F172A' }).catch(() => {});
  }, []);

  // Load persisted IndexedDB state and ensure every cert has an active cycle
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [loadedCustom, loadedCycles, loadedHistory] = await Promise.all([
          loadCustomBanks(),
          loadCycles(),
          loadHistory(),
        ]);
        if (!mounted) return;

        const allCerts = [...builtIn, ...loadedCustom];
        const nextCycles = { ...loadedCycles };
        for (const cert of allCerts) {
          if (!nextCycles[cert.id]) {
            const c = createCycle(cert, 1);
            nextCycles[cert.id] = c;
            await saveCycle(c);
          }
        }

        setCustomBanks(loadedCustom);
        setCycles(nextCycles);
        setHistory(loadedHistory);
        if (!selectedCertId && allCerts[0]) {
          setSelectedCertId(allCerts[0].id);
        }
      } finally {
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [builtIn]);

  const selectedCert =
    certifications.find((c) => c.id === selectedCertId) ?? certifications[0];
  const selectedCycle = selectedCert ? cycles[selectedCert.id] : undefined;

  const getQuestionsMap = (cert: CertificationBank): Map<string, Question> =>
    new Map(cert.questions.map((q) => [q.id, q]));

  const handleSelectCert = async (id: string) => {
    setSelectedCertId(id);
    if (!cycles[id]) {
      const cert = certifications.find((c) => c.id === id);
      if (cert) {
        const c = createCycle(cert, 1);
        setCycles((prev) => ({ ...prev, [id]: c }));
        await saveCycle(c);
      }
    }
    setActiveTab('simulations');
  };

  const handleImportBank = async (bank: CertificationBank) => {
    await saveCustomBank(bank);
    const newCycle = createCycle(bank, 1);
    await saveCycle(newCycle);
    setCustomBanks((prev) => {
      const filtered = prev.filter((b) => b.id !== bank.id);
      return [...filtered, bank];
    });
    setCycles((prev) => ({ ...prev, [bank.id]: newCycle }));
    setSelectedCertId(bank.id);
  };

  const handleDeleteCustomBank = async (id: string) => {
    await deleteCustomBank(id);
    setCustomBanks((prev) => prev.filter((b) => b.id !== id));
    setCycles((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    if (selectedCertId === id && builtIn[0]) {
      setSelectedCertId(builtIn[0].id);
    }
  };

  const handleNewCycle = async () => {
    if (!selectedCert) return;
    const nextNum = (cycles[selectedCert.id]?.cycleNumber ?? 0) + 1;
    const fresh = createCycle(selectedCert, nextNum);
    setCycles((prev) => ({ ...prev, [selectedCert.id]: fresh }));
    await saveCycle(fresh);
  };

  const updateSlotInCycle = async (certId: string, updatedSlot: SimulationSlot) => {
    const currentCycle = cycles[certId];
    if (!currentCycle) return;
    const nextCycle: CertificationCycle = {
      ...currentCycle,
      simulations: currentCycle.simulations.map((s) =>
        s.index === updatedSlot.index ? updatedSlot : s
      ),
    };
    setCycles((prev) => ({ ...prev, [certId]: nextCycle }));
    await saveCycle(nextCycle);
  };

  const handleStartSimulation = async (
    simIndex: number,
    mode: SimulationMode,
    restart = false
  ) => {
    if (!selectedCert || !selectedCycle) return;
    const slot = selectedCycle.simulations.find((s) => s.index === simIndex);
    if (!slot) return;

    if (restart || slot.status === 'pending') {
      const resetSlot: SimulationSlot = {
        ...slot,
        mode,
        status: 'in_progress',
        currentQuestionIndex: 0,
        answers: {},
        flaggedIds: [],
        checkedIds: [],
        remainingSeconds: slot.durationMinutes * 60,
      };
      await updateSlotInCycle(selectedCert.id, resetSlot);
    }
    setScreen({ type: 'exam', certId: selectedCert.id, simIndex });
  };

  const handleFinishSimulation = async (
    cert: CertificationBank,
    finalSlot: SimulationSlot
  ) => {
    const qMap = getQuestionsMap(cert);
    const grade = gradeSimulation(
      finalSlot.questionIds,
      finalSlot.answers,
      qMap,
      cert.passingScore
    );
    const completedAt = new Date().toISOString();

    const completedSlot: SimulationSlot = {
      ...finalSlot,
      status: 'completed',
      lastScorePercent: grade.scorePercent,
      lastScaledScore: grade.scaledScore,
      lastPassed: grade.passed,
      completedAt,
    };
    await updateSlotInCycle(cert.id, completedSlot);

    const cycleNum = cycles[cert.id]?.cycleNumber ?? 1;
    const entry: AttemptHistoryEntry = {
      id: `${cert.id}-c${cycleNum}-s${finalSlot.index}-${Date.now()}`,
      certificationId: cert.id,
      certificationCode: cert.code,
      certificationName: cert.name,
      cycleNumber: cycleNum,
      simulationIndex: finalSlot.index,
      mode: finalSlot.mode,
      correctCount: grade.correctCount,
      totalCount: grade.totalCount,
      scorePercent: grade.scorePercent,
      scaledScore: grade.scaledScore,
      passed: grade.passed,
      completedAt,
      questionIds: finalSlot.questionIds,
      answers: finalSlot.answers,
      flaggedIds: finalSlot.flaggedIds,
    };
    await addHistoryEntry(entry);
    setHistory((prev) => [entry, ...prev]);

    setScreen({
      type: 'results',
      certId: cert.id,
      simIndex: finalSlot.index,
      questionIds: finalSlot.questionIds,
      answers: finalSlot.answers,
      flaggedIds: finalSlot.flaggedIds,
    });
  };

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Cargando CertiPrep...
      </div>
    );
  }

  if (screen.type === 'exam') {
    const cert = certifications.find((c) => c.id === screen.certId);
    const slot = cycles[screen.certId]?.simulations.find(
      (s) => s.index === screen.simIndex
    );
    if (cert && slot) {
      return (
        <ExamRunner
          bank={cert}
          slot={slot}
          questionsById={getQuestionsMap(cert)}
          onSaveProgress={(updated) => updateSlotInCycle(cert.id, updated)}
          onPauseExit={async (updated) => {
            await updateSlotInCycle(cert.id, updated);
            setScreen({ type: 'tabs' });
          }}
          onFinish={(finalSlot) => handleFinishSimulation(cert, finalSlot)}
        />
      );
    }
  }

  if (screen.type === 'results') {
    const cert = certifications.find((c) => c.id === screen.certId);
    if (cert) {
      return (
        <div className="min-h-screen bg-slate-950 px-4 pt-4 safe-top">
          <div className="mx-auto max-w-lg">
            <ResultsView
              bank={cert}
              simulationIndex={screen.simIndex}
              questionIds={screen.questionIds}
              answers={screen.answers}
              flaggedIds={screen.flaggedIds}
              questionsById={getQuestionsMap(cert)}
              onBack={() => setScreen({ type: 'tabs' })}
            />
          </div>
        </div>
      );
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 safe-top">
      <div className="mx-auto max-w-lg px-4 pt-4">
        {activeTab === 'certifications' && (
          <CertificationsView
            certifications={certifications}
            selectedId={selectedCert?.id ?? ''}
            cycles={cycles}
            onSelect={handleSelectCert}
            onImportBank={handleImportBank}
            onDeleteCustomBank={handleDeleteCustomBank}
          />
        )}

        {activeTab === 'simulations' && selectedCert && selectedCycle && (
          <SimulationsView
            bank={selectedCert}
            cycle={selectedCycle}
            onChangeCertification={() => setActiveTab('certifications')}
            onStartSimulation={handleStartSimulation}
            onReviewSimulation={(simIndex) => {
              const slot = selectedCycle.simulations.find(
                (s) => s.index === simIndex
              );
              if (slot) {
                setScreen({
                  type: 'results',
                  certId: selectedCert.id,
                  simIndex,
                  questionIds: slot.questionIds,
                  answers: slot.answers,
                  flaggedIds: slot.flaggedIds,
                });
              }
            }}
            onNewCycle={handleNewCycle}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            history={history}
            certifications={certifications}
            onOpenAttempt={(entry) =>
              setScreen({
                type: 'results',
                certId: entry.certificationId,
                simIndex: entry.simulationIndex,
                questionIds: entry.questionIds,
                answers: entry.answers,
                flaggedIds: entry.flaggedIds,
              })
            }
          />
        )}
      </div>

      <BottomNav activeTab={activeTab} onChange={setActiveTab} />
    </div>
  );
}

export default App;

import { StatusBar, Style } from '@capacitor/status-bar';
import { ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BottomNav, type MainTab } from './components/BottomNav';
import { CertificationsView } from './components/CertificationsView';
import { CloudProvidersView } from './components/CloudProvidersView';
import { ExamRunner } from './components/ExamRunner';
import { HistoryView } from './components/HistoryView';
import { LanguageToggle } from './components/LanguageToggle';
import { ResultsView } from './components/ResultsView';
import { SideNav } from './components/SideNav';
import { SimulationsView } from './components/SimulationsView';
import { ThemeToggle, type ThemeMode } from './components/ThemeToggle';
import { getBuiltInCertifications } from './data/certifications/registry';
import { normalizeProviderId } from './data/providers';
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
  QuestionLanguage,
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

const LANG_STORAGE_KEY = 'certiprep-lang';
const THEME_STORAGE_KEY = 'certiprep-theme';

function readInitialLanguage(): QuestionLanguage {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'es') return saved;
  } catch {
    // ignore storage access issues
  }
  return 'es';
}

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

export function App() {
  const builtIn = useMemo(() => getBuiltInCertifications(), []);
  const [customBanks, setCustomBanks] = useState<CertificationBank[]>([]);
  const [cycles, setCycles] = useState<Record<string, CertificationCycle>>({});
  const [history, setHistory] = useState<AttemptHistoryEntry[]>([]);
  const [selectedCertId, setSelectedCertId] = useState<string>(
    builtIn[0]?.id ?? ''
  );
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    null
  );
  const [viewingCertId, setViewingCertId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('clouds');
  const [screen, setScreen] = useState<ActiveScreen>({ type: 'tabs' });
  const [language, setLanguage] = useState<QuestionLanguage>(readInitialLanguage);
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [ready, setReady] = useState(false);

  const certifications = useMemo(
    () => [...builtIn, ...customBanks],
    [builtIn, customBanks]
  );

  const handleChangeLanguage = (lang: QuestionLanguage) => {
    setLanguage(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0F172A' : '#F8FAFC');
    }
    StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
    StatusBar.setBackgroundColor({ color: isDark ? '#0F172A' : '#F8FAFC' }).catch(() => {});
  }, [theme]);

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
          const existingCycle = nextCycles[cert.id];
          const allPending =
            existingCycle?.simulations.every((s) => s.status === 'pending') ?? false;
          if (
            !existingCycle ||
            (allPending && existingCycle.totalQuestions !== cert.totalQuestions)
          ) {
            const c = createCycle(cert, existingCycle?.cycleNumber ?? 1);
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
    certifications.find((c) => c.id === (viewingCertId ?? selectedCertId)) ??
    certifications[0];
  const selectedCycle = selectedCert ? cycles[selectedCert.id] : undefined;

  const getQuestionsMap = (cert: CertificationBank): Map<string, Question> =>
    new Map(cert.questions.map((q) => [q.id, q]));

  const handleSelectCert = async (id: string) => {
    setSelectedCertId(id);
    setViewingCertId(id);
    if (!cycles[id]) {
      const cert = certifications.find((c) => c.id === id);
      if (cert) {
        const c = createCycle(cert, 1);
        setCycles((prev) => ({ ...prev, [id]: c }));
        await saveCycle(c);
      }
    }
    setActiveTab('clouds');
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
    setSelectedProviderId(normalizeProviderId(bank.provider));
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
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">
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
          language={language}
          onChangeLanguage={handleChangeLanguage}
          theme={theme}
          onChangeTheme={setTheme}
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
        <div className="min-h-screen bg-slate-50 px-4 pt-4 text-slate-900 safe-top dark:bg-slate-950 dark:text-slate-100 md:px-8 md:pt-6">
          <div className="mx-auto max-w-5xl">
            <ResultsView
              bank={cert}
              simulationIndex={screen.simIndex}
              questionIds={screen.questionIds}
              answers={screen.answers}
              flaggedIds={screen.flaggedIds}
              questionsById={getQuestionsMap(cert)}
              language={language}
              onChangeLanguage={handleChangeLanguage}
              theme={theme}
              onChangeTheme={setTheme}
              onBack={() => setScreen({ type: 'tabs' })}
            />
          </div>
        </div>
      );
    }
  }

  const handleTabChange = (tab: MainTab) => {
    if (tab === 'clouds') {
      setSelectedProviderId(null);
      setViewingCertId(null);
    }
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 md:pl-64">
      <SideNav
        activeTab={activeTab}
        onChange={handleTabChange}
        selectedCert={selectedCert}
        onOpenCert={(cert) => {
          setSelectedProviderId(normalizeProviderId(cert.provider));
          setSelectedCertId(cert.id);
          setViewingCertId(cert.id);
          setActiveTab('clouds');
        }}
        language={language}
        onChangeLanguage={handleChangeLanguage}
        theme={theme}
        onChangeTheme={setTheme}
      />

      {/* Mobile Top Brand Bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur-md safe-top dark:border-slate-800/80 dark:bg-slate-950/90 md:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950">
            <ShieldCheck className="h-4 w-4 stroke-[2.4]" />
          </div>
          <span className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
            CertiPrep
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle theme={theme} onChange={setTheme} compact />
          <LanguageToggle language={language} onChange={handleChangeLanguage} compact />
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-4 md:px-8 md:pt-8">
        {activeTab === 'clouds' && !selectedProviderId && !viewingCertId && (
          <CloudProvidersView
            certifications={certifications}
            cycles={cycles}
            onSelectProvider={(pid) => {
              setSelectedProviderId(pid);
              setViewingCertId(null);
            }}
            onImportBank={handleImportBank}
          />
        )}

        {activeTab === 'clouds' && selectedProviderId && !viewingCertId && (
          <CertificationsView
            providerId={selectedProviderId}
            certifications={certifications.filter(
              (c) => normalizeProviderId(c.provider) === selectedProviderId
            )}
            selectedId={selectedCert?.id ?? ''}
            cycles={cycles}
            onBackToClouds={() => setSelectedProviderId(null)}
            onSelect={handleSelectCert}
            onImportBank={handleImportBank}
            onDeleteCustomBank={handleDeleteCustomBank}
          />
        )}

        {activeTab === 'clouds' && viewingCertId && selectedCert && selectedCycle && (
          <SimulationsView
            bank={selectedCert}
            cycle={selectedCycle}
            onBackToClouds={() => {
              setViewingCertId(null);
              setSelectedProviderId(null);
            }}
            onChangeCertification={() => {
              setSelectedProviderId(normalizeProviderId(selectedCert.provider));
              setViewingCertId(null);
            }}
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

      <BottomNav activeTab={activeTab} onChange={handleTabChange} />
    </div>
  );
}

export default App;

import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { CloudOff, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav, type MainTab } from './components/BottomNav';
import { CertificationsView } from './components/CertificationsView';
import { CloudProvidersView } from './components/CloudProvidersView';
import { ExamRunner } from './components/ExamRunner';
import { HistoryView } from './components/HistoryView';
import { LanguageToggle } from './components/LanguageToggle';
import { ResultsView } from './components/ResultsView';
import { SideNav } from './components/SideNav';
import { SimulationsView } from './components/SimulationsView';
import { SyncModal } from './components/SyncModal';
import { ThemeToggle, type ThemeMode } from './components/ThemeToggle';
import { getBuiltInCertifications } from './data/certifications/registry';
import { normalizeProviderId } from './data/providers';
import {
  clearSyncConfig,
  findOrCreateSyncGist,
  loadSyncConfig,
  mergeSyncPayloads,
  pullSyncPayload,
  pushSyncPayload,
  saveSyncConfig,
  validateGitHubToken,
  type SyncConfig,
  type SyncPayload,
  type SyncStatus,
} from './lib/githubSync';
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
const DUAL_LANG_STORAGE_KEY = 'certiprep-dual-lang';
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

function readInitialDualLanguage(): boolean {
  try {
    return localStorage.getItem(DUAL_LANG_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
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
  const [dualLanguage, setDualLanguage] = useState<boolean>(
    readInitialDualLanguage
  );
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [ready, setReady] = useState(false);

  // GitHub Gist Automatic Sync State
  const [syncConfig, setSyncConfig] = useState<SyncConfig | null>(() =>
    loadSyncConfig()
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    loadSyncConfig() ? 'idle' : 'unconfigured'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [showSyncModal, setShowSyncModal] = useState(false);

  // Refs for latest state inside async/debounced background sync
  const customBanksRef = useRef(customBanks);
  const cyclesRef = useRef(cycles);
  const historyRef = useRef(history);
  const syncConfigRef = useRef(syncConfig);
  const syncInFlightRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);

  useEffect(() => {
    customBanksRef.current = customBanks;
  }, [customBanks]);
  useEffect(() => {
    cyclesRef.current = cycles;
  }, [cycles]);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);
  useEffect(() => {
    syncConfigRef.current = syncConfig;
  }, [syncConfig]);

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

  const handleToggleDual = () => {
    setDualLanguage((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(DUAL_LANG_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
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

  const applyMergedToLocal = useCallback(
    async (merged: SyncPayload) => {
      const existingBankIds = new Set(customBanksRef.current.map((b) => b.id));
      for (const bank of merged.customBanks) {
        if (!existingBankIds.has(bank.id)) {
          await saveCustomBank(bank);
        }
      }
      for (const cyc of Object.values(merged.cycles)) {
        await saveCycle(cyc);
      }
      const existingHistoryIds = new Set(historyRef.current.map((h) => h.id));
      for (const entry of merged.history) {
        if (!existingHistoryIds.has(entry.id)) {
          await addHistoryEntry(entry);
        }
      }

      customBanksRef.current = merged.customBanks;
      cyclesRef.current = merged.cycles;
      historyRef.current = merged.history;

      setCustomBanks(merged.customBanks);
      setCycles(merged.cycles);
      setHistory(merged.history);
    },
    []
  );

  const runAutoSync = useCallback(
    async (mode: 'pull-merge' | 'push-merge' = 'pull-merge') => {
      const cfg = syncConfigRef.current;
      if (!cfg) {
        setSyncStatus('unconfigured');
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setSyncStatus('offline');
        return;
      }
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);

      try {
        const localPayload: SyncPayload = {
          version: 1,
          updatedAt: new Date().toISOString(),
          cycles: cyclesRef.current,
          history: historyRef.current,
          customBanks: customBanksRef.current,
        };

        const gistId = await findOrCreateSyncGist(
          cfg.token,
          cfg.gistId,
          localPayload
        );
        const remotePayload = await pullSyncPayload(cfg.token, gistId);

        let finalLastSync = new Date().toISOString();
        if (remotePayload) {
          const { merged, localChanged, remoteNeedsUpdate } = mergeSyncPayloads(
            localPayload,
            remotePayload
          );
          if (localChanged) {
            await applyMergedToLocal(merged);
          }
          if (remoteNeedsUpdate || mode === 'push-merge') {
            await pushSyncPayload(cfg.token, gistId, merged);
          }
        } else {
          await pushSyncPayload(cfg.token, gistId, localPayload);
        }

        const nextCfg: SyncConfig = {
          ...cfg,
          gistId,
          lastSyncedAt: finalLastSync,
        };
        saveSyncConfig(nextCfg);
        syncConfigRef.current = nextCfg;
        setSyncConfig(nextCfg);
        setSyncStatus('synced');
      } catch (err) {
        const isOffline =
          typeof navigator !== 'undefined' && navigator.onLine === false;
        setSyncStatus(isOffline ? 'offline' : 'error');
        setSyncError(
          err instanceof Error ? err.message : 'Error de sincronización.'
        );
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [applyMergedToLocal]
  );

  const scheduleAutoPush = useCallback(
    (delayMs = 0) => {
      if (!syncConfigRef.current) return;
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
      }
      if (delayMs <= 0) {
        void runAutoSync('push-merge');
      } else {
        pushTimerRef.current = window.setTimeout(() => {
          pushTimerRef.current = null;
          void runAutoSync('push-merge');
        }, delayMs);
      }
    },
    [runAutoSync]
  );

  // Initial IndexedDB load + automatic initial sync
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

        customBanksRef.current = loadedCustom;
        cyclesRef.current = nextCycles;
        historyRef.current = loadedHistory;

        setCustomBanks(loadedCustom);
        setCycles(nextCycles);
        setHistory(loadedHistory);
        if (!selectedCertId && allCerts[0]) {
          setSelectedCertId(allCerts[0].id);
        }
      } finally {
        if (mounted) {
          setReady(true);
          if (syncConfigRef.current) {
            void runAutoSync('pull-merge');
          }
        }
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [builtIn]);

  // Automatic background pull/merge when returning to app or regaining internet
  useEffect(() => {
    const onFocusOrOnline = () => {
      if (syncConfigRef.current) {
        void runAutoSync('pull-merge');
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && syncConfigRef.current) {
        void runAutoSync('pull-merge');
      }
    };
    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);
    document.addEventListener('visibilitychange', onVisibility);

    let capHandle: { remove: () => Promise<void> } | null = null;
    CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive && syncConfigRef.current) {
        void runAutoSync('pull-merge');
      }
    })
      .then((h) => {
        capHandle = h;
      })
      .catch(() => {});

    return () => {
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
      document.removeEventListener('visibilitychange', onVisibility);
      capHandle?.remove();
    };
  }, [runAutoSync]);

  const handleConnectSync = async (
    rawToken: string
  ): Promise<{ ok: boolean; error?: string }> => {
    const validation = await validateGitHubToken(rawToken);
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }
    const cfg: SyncConfig = {
      token: rawToken.trim(),
      username: validation.username,
    };
    saveSyncConfig(cfg);
    syncConfigRef.current = cfg;
    setSyncConfig(cfg);
    await runAutoSync('pull-merge');
    return { ok: true };
  };

  const handleDisconnectSync = () => {
    clearSyncConfig();
    syncConfigRef.current = null;
    setSyncConfig(null);
    setSyncStatus('unconfigured');
    setSyncError(null);
  };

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
        const nextCycles = { ...cyclesRef.current, [id]: c };
        cyclesRef.current = nextCycles;
        setCycles(nextCycles);
        await saveCycle(c);
      }
    }
    setActiveTab('clouds');
  };

  const handleImportBank = async (bank: CertificationBank) => {
    await saveCustomBank(bank);
    const newCycle = createCycle(bank, 1);
    await saveCycle(newCycle);
    const nextBanks = [
      ...customBanksRef.current.filter((b) => b.id !== bank.id),
      bank,
    ];
    const nextCycles = { ...cyclesRef.current, [bank.id]: newCycle };
    customBanksRef.current = nextBanks;
    cyclesRef.current = nextCycles;
    setCustomBanks(nextBanks);
    setCycles(nextCycles);
    setSelectedCertId(bank.id);
    setSelectedProviderId(normalizeProviderId(bank.provider));
    scheduleAutoPush(0);
  };

  const handleDeleteCustomBank = async (id: string) => {
    await deleteCustomBank(id);
    const nextBanks = customBanksRef.current.filter((b) => b.id !== id);
    const nextCycles = { ...cyclesRef.current };
    delete nextCycles[id];
    customBanksRef.current = nextBanks;
    cyclesRef.current = nextCycles;
    setCustomBanks(nextBanks);
    setCycles(nextCycles);
    if (selectedCertId === id && builtIn[0]) {
      setSelectedCertId(builtIn[0].id);
    }
    scheduleAutoPush(0);
  };

  const handleNewCycle = async () => {
    if (!selectedCert) return;
    const nextNum = (cycles[selectedCert.id]?.cycleNumber ?? 0) + 1;
    const fresh = createCycle(selectedCert, nextNum);
    fresh.updatedAt = new Date().toISOString();
    const nextCycles = { ...cyclesRef.current, [selectedCert.id]: fresh };
    cyclesRef.current = nextCycles;
    setCycles(nextCycles);
    await saveCycle(fresh);
    scheduleAutoPush(0);
  };

  const updateSlotInCycle = async (
    certId: string,
    updatedSlot: SimulationSlot,
    pushDelayMs = 2500
  ) => {
    const currentCycle = cyclesRef.current[certId];
    if (!currentCycle) return;
    const now = new Date().toISOString();
    const stampedSlot: SimulationSlot = { ...updatedSlot, updatedAt: now };
    const nextCycle: CertificationCycle = {
      ...currentCycle,
      updatedAt: now,
      simulations: currentCycle.simulations.map((s) =>
        s.index === stampedSlot.index ? stampedSlot : s
      ),
    };
    const nextCycles = { ...cyclesRef.current, [certId]: nextCycle };
    cyclesRef.current = nextCycles;
    setCycles(nextCycles);
    await saveCycle(nextCycle);
    scheduleAutoPush(pushDelayMs);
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
      await updateSlotInCycle(selectedCert.id, resetSlot, 0);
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
      updatedAt: completedAt,
    };
    await updateSlotInCycle(cert.id, completedSlot, 2500);

    const cycleNum = cyclesRef.current[cert.id]?.cycleNumber ?? 1;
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
    const nextHistory = [entry, ...historyRef.current];
    historyRef.current = nextHistory;
    setHistory(nextHistory);

    scheduleAutoPush(0);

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
          dualLanguage={dualLanguage}
          onToggleDual={handleToggleDual}
          theme={theme}
          onChangeTheme={setTheme}
          onSaveProgress={(updated) => updateSlotInCycle(cert.id, updated, 2500)}
          onPauseExit={async (updated) => {
            await updateSlotInCycle(cert.id, updated, 0);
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
              dualLanguage={dualLanguage}
              onToggleDual={handleToggleDual}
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
        dualLanguage={dualLanguage}
        onToggleDual={handleToggleDual}
        theme={theme}
        onChangeTheme={setTheme}
        syncStatus={syncStatus}
        onOpenSync={() => setShowSyncModal(true)}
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
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSyncModal(true)}
            title="Sincronización automática"
            aria-label="Sincronización automática"
            className="relative inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {syncStatus === 'syncing' ? (
              <Loader2 className="h-4 w-4 animate-spin text-amber-500" />
            ) : syncStatus === 'offline' ? (
              <CloudOff className="h-4 w-4 text-slate-400" />
            ) : (
              <RefreshCw
                className={`h-4 w-4 ${
                  syncStatus === 'synced' || syncStatus === 'idle'
                    ? 'text-emerald-500'
                    : syncStatus === 'error'
                    ? 'text-rose-500'
                    : 'text-amber-500'
                }`}
              />
            )}
            {(syncStatus === 'synced' || syncStatus === 'idle') && (
              <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-emerald-500" />
            )}
          </button>
          <ThemeToggle theme={theme} onChange={setTheme} compact />
          <LanguageToggle
            language={language}
            onChange={handleChangeLanguage}
            dualLanguage={dualLanguage}
            onToggleDual={handleToggleDual}
            compact
          />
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

      <SyncModal
        open={showSyncModal}
        config={syncConfig}
        status={syncStatus}
        errorMsg={syncError}
        onClose={() => setShowSyncModal(false)}
        onConnect={handleConnectSync}
        onDisconnect={handleDisconnectSync}
      />
    </div>
  );
}

export default App;

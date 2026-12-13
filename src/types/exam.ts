export interface QuestionOption {
  key: string;
  text: string;
}

export interface Question {
  id: string;
  number: number;
  prompt: string;
  options: QuestionOption[];
  correctAnswers: string[];
  selectCount: number;
  explanation?: string;
  images?: string[];
}

export interface CertificationBank {
  id: string;
  code: string;
  name: string;
  provider: string;
  level: string;
  questionsPerExam: number;
  durationMinutes: number;
  passingScore: number;
  accentColor: string;
  totalQuestions: number;
  questions: Question[];
  isBuiltIn?: boolean;
}

export type SimulationMode = 'exam' | 'study';

export type SimulationStatus = 'pending' | 'in_progress' | 'completed';

export interface SimulationSlot {
  index: number; // 1-based simulation index
  questionIds: string[];
  durationMinutes: number;
  status: SimulationStatus;
  mode: SimulationMode;
  currentQuestionIndex: number;
  answers: Record<string, string[]>;
  flaggedIds: string[];
  checkedIds: string[]; // used in study mode
  remainingSeconds: number;
  lastScorePercent?: number;
  lastScaledScore?: number;
  lastPassed?: boolean;
  completedAt?: string;
}

export interface CertificationCycle {
  certificationId: string;
  cycleNumber: number;
  createdAt: string;
  questionsPerExam: number;
  totalQuestions: number;
  simulations: SimulationSlot[];
}

export interface AttemptHistoryEntry {
  id: string;
  certificationId: string;
  certificationCode: string;
  certificationName: string;
  cycleNumber: number;
  simulationIndex: number;
  mode: SimulationMode;
  correctCount: number;
  totalCount: number;
  scorePercent: number;
  scaledScore: number;
  passed: boolean;
  completedAt: string;
  questionIds: string[];
  answers: Record<string, string[]>;
  flaggedIds: string[];
}

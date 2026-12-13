import type {
  AttemptHistoryEntry,
  CertificationBank,
  CertificationCycle,
  Question,
} from '../types/exam';

const DB_NAME = 'certiprep-db';
const DB_VERSION = 1;
const STORE_CUSTOM_BANKS = 'customBanks';
const STORE_CYCLES = 'cycles';
const STORE_HISTORY = 'history';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CUSTOM_BANKS)) {
        db.createObjectStore(STORE_CUSTOM_BANKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CYCLES)) {
        db.createObjectStore(STORE_CYCLES, { keyPath: 'certificationId' });
      }
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        db.createObjectStore(STORE_HISTORY, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadCustomBanks(): Promise<CertificationBank[]> {
  const list = await getAllFromStore<CertificationBank>(STORE_CUSTOM_BANKS);
  return list.map((b) => ({ ...b, isBuiltIn: false }));
}

export async function saveCustomBank(bank: CertificationBank): Promise<void> {
  await putInStore(STORE_CUSTOM_BANKS, { ...bank, isBuiltIn: false });
}

export async function deleteCustomBank(certificationId: string): Promise<void> {
  await deleteFromStore(STORE_CUSTOM_BANKS, certificationId);
  await deleteFromStore(STORE_CYCLES, certificationId);
}

export async function loadCycles(): Promise<Record<string, CertificationCycle>> {
  const list = await getAllFromStore<CertificationCycle>(STORE_CYCLES);
  const map: Record<string, CertificationCycle> = {};
  for (const cycle of list) {
    map[cycle.certificationId] = cycle;
  }
  return map;
}

export async function saveCycle(cycle: CertificationCycle): Promise<void> {
  await putInStore(STORE_CYCLES, cycle);
}

export async function loadHistory(): Promise<AttemptHistoryEntry[]> {
  const list = await getAllFromStore<AttemptHistoryEntry>(STORE_HISTORY);
  return list.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

export async function addHistoryEntry(entry: AttemptHistoryEntry): Promise<void> {
  await putInStore(STORE_HISTORY, entry);
}

export interface BankValidationResult {
  valid: boolean;
  bank?: CertificationBank;
  error?: string;
}

/**
 * Validates and normalizes an imported JSON bank so Roberto can upload
 * future certification banks directly from his phone.
 */
export function validateCertificationBank(raw: unknown): BankValidationResult {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'El archivo JSON no contiene un objeto válido.' };
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.code !== 'string' || !obj.code.trim()) {
    return { valid: false, error: 'Falta el campo obligatorio "code" (ej. DVA-C02).' };
  }
  if (typeof obj.name !== 'string' || !obj.name.trim()) {
    return { valid: false, error: 'Falta el campo obligatorio "name" (nombre del examen).' };
  }
  if (!Array.isArray(obj.questions) || obj.questions.length === 0) {
    return { valid: false, error: 'El campo "questions" debe ser una lista no vacía.' };
  }

  const normalizedQuestions: Question[] = [];
  for (let i = 0; i < obj.questions.length; i++) {
    const q = obj.questions[i] as Record<string, unknown>;
    if (!q || typeof q.prompt !== 'string' || !q.prompt.trim()) {
      return { valid: false, error: `Pregunta #${i + 1} no tiene enunciado ("prompt").` };
    }
    if (!Array.isArray(q.options) || q.options.length < 2) {
      return { valid: false, error: `Pregunta #${i + 1} debe tener al menos 2 opciones.` };
    }
    if (!Array.isArray(q.correctAnswers) || q.correctAnswers.length === 0) {
      return {
        valid: false,
        error: `Pregunta #${i + 1} no tiene respuestas correctas ("correctAnswers").`,
      };
    }
    const id = typeof q.id === 'string' && q.id.trim() ? q.id : `q-${i + 1}`;
    const num = typeof q.number === 'number' ? q.number : i + 1;
    const translations =
      q.translations && typeof q.translations === 'object'
        ? (q.translations as Question['translations'])
        : undefined;
    normalizedQuestions.push({
      id,
      number: num,
      prompt: q.prompt.trim(),
      options: q.options.map((o) => ({
        key: String((o as Record<string, unknown>).key ?? ''),
        text: String((o as Record<string, unknown>).text ?? ''),
      })),
      correctAnswers: q.correctAnswers.map((a) => String(a)),
      selectCount:
        typeof q.selectCount === 'number' && q.selectCount > 0
          ? q.selectCount
          : q.correctAnswers.length,
      explanation: typeof q.explanation === 'string' ? q.explanation : undefined,
      images: Array.isArray(q.images) ? q.images.map(String) : undefined,
      translations,
    });
  }

  const slug = obj.code
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const bank: CertificationBank = {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `custom-${slug}`,
    code: obj.code.trim(),
    name: obj.name.trim(),
    provider: typeof obj.provider === 'string' && obj.provider.trim() ? obj.provider.trim() : 'Custom',
    level: typeof obj.level === 'string' && obj.level.trim() ? obj.level.trim() : 'Associate',
    questionsPerExam:
      typeof obj.questionsPerExam === 'number' && obj.questionsPerExam > 0
        ? obj.questionsPerExam
        : 65,
    durationMinutes:
      typeof obj.durationMinutes === 'number' && obj.durationMinutes > 0
        ? obj.durationMinutes
        : 130,
    passingScore:
      typeof obj.passingScore === 'number' && obj.passingScore > 0
        ? obj.passingScore
        : 72,
    accentColor:
      typeof obj.accentColor === 'string' && obj.accentColor.trim()
        ? obj.accentColor.trim()
        : '#FF9900',
    totalQuestions: normalizedQuestions.length,
    questions: normalizedQuestions,
    isBuiltIn: false,
  };

  return { valid: true, bank };
}

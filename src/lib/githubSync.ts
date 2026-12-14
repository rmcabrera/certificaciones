import type {
  AttemptHistoryEntry,
  CertificationBank,
  CertificationCycle,
  SimulationSlot,
} from '../types/exam';

const SYNC_CONFIG_KEY = 'certiprep-gh-sync';
const SYNC_FILENAME = 'certiprep-sync.json';
const GITHUB_API = 'https://api.github.com';

export interface SyncConfig {
  token: string;
  gistId?: string;
  username?: string;
  lastSyncedAt?: string;
}

export interface SyncPayload {
  version: 1;
  updatedAt: string;
  cycles: Record<string, CertificationCycle>;
  history: AttemptHistoryEntry[];
  customBanks: CertificationBank[];
}

export type SyncStatus =
  | 'unconfigured'
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export function loadSyncConfig(): SyncConfig | null {
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SyncConfig;
    if (!parsed || typeof parsed.token !== 'string' || !parsed.token.trim()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSyncConfig(config: SyncConfig): void {
  try {
    localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function clearSyncConfig(): void {
  try {
    localStorage.removeItem(SYNC_CONFIG_KEY);
  } catch {
    // ignore
  }
}

function githubHeaders(token: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export async function validateGitHubToken(
  token: string
): Promise<{ ok: boolean; username?: string; error?: string }> {
  const clean = token.trim();
  if (!clean) {
    return { ok: false, error: 'Ingresa un token válido de GitHub.' };
  }
  try {
    const res = await fetch(`${GITHUB_API}/user`, {
      headers: githubHeaders(clean),
    });
    if (!res.ok) {
      if (res.status === 401) {
        return {
          ok: false,
          error: 'Token inválido o expirado. Verifica que sea un token Classic válido.',
        };
      }
      return { ok: false, error: `Error de GitHub (${res.status}).` };
    }
    const scopes = res.headers.get('x-oauth-scopes') ?? '';
    if (scopes && !scopes.split(',').map((s) => s.trim()).includes('gist')) {
      return {
        ok: false,
        error: 'El token no tiene el permiso "gist" habilitado.',
      };
    }
    const user = (await res.json()) as { login?: string };
    return { ok: true, username: user.login ?? 'GitHub' };
  } catch {
    return { ok: false, error: 'Sin conexión a internet para validar el token.' };
  }
}

interface GitHubGistFile {
  filename?: string;
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}

interface GitHubGistResponse {
  id: string;
  files?: Record<string, GitHubGistFile>;
}

export async function findOrCreateSyncGist(
  token: string,
  knownGistId?: string,
  initialPayload?: SyncPayload
): Promise<string> {
  const headers = githubHeaders(token);

  if (knownGistId) {
    const check = await fetch(`${GITHUB_API}/gists/${knownGistId}`, { headers });
    if (check.ok) {
      return knownGistId;
    }
  }

  // Search existing user gists for certiprep-sync.json
  const listRes = await fetch(`${GITHUB_API}/gists?per_page=100`, { headers });
  if (!listRes.ok) {
    throw new Error(`No se pudieron listar tus Gists (${listRes.status})`);
  }
  const gists = (await listRes.json()) as GitHubGistResponse[];
  const existing = gists.find(
    (g) => g.files && Boolean(g.files[SYNC_FILENAME])
  );
  if (existing) {
    return existing.id;
  }

  // Create a new secret (private) Gist
  const seed: SyncPayload = initialPayload ?? {
    version: 1,
    updatedAt: new Date().toISOString(),
    cycles: {},
    history: [],
    customBanks: [],
  };

  const createRes = await fetch(`${GITHUB_API}/gists`, {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      description: 'CertiPrep Auto-Sync Data (Private)',
      public: false,
      files: {
        [SYNC_FILENAME]: {
          content: JSON.stringify(seed),
        },
      },
    }),
  });
  if (!createRes.ok) {
    throw new Error(`No se pudo crear el Gist privado (${createRes.status})`);
  }
  const created = (await createRes.json()) as GitHubGistResponse;
  return created.id;
}

export async function pullSyncPayload(
  token: string,
  gistId: string
): Promise<SyncPayload | null> {
  const headers = githubHeaders(token);
  const res = await fetch(`${GITHUB_API}/gists/${gistId}`, {
    headers,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Error al descargar sincronización (${res.status})`);
  }
  const gist = (await res.json()) as GitHubGistResponse;
  const file = gist.files?.[SYNC_FILENAME];
  if (!file) return null;

  let rawText = file.content ?? '';
  if (file.truncated && file.raw_url) {
    const rawRes = await fetch(file.raw_url, { headers, cache: 'no-store' });
    if (rawRes.ok) {
      rawText = await rawRes.text();
    }
  }
  if (!rawText.trim()) return null;

  const parsed = JSON.parse(rawText) as SyncPayload;
  if (!parsed || typeof parsed !== 'object') return null;
  return {
    version: 1,
    updatedAt: parsed.updatedAt ?? new Date(0).toISOString(),
    cycles: parsed.cycles ?? {},
    history: Array.isArray(parsed.history) ? parsed.history : [],
    customBanks: Array.isArray(parsed.customBanks) ? parsed.customBanks : [],
  };
}

export async function pushSyncPayload(
  token: string,
  gistId: string,
  payload: SyncPayload
): Promise<void> {
  const res = await fetch(`${GITHUB_API}/gists/${gistId}`, {
    method: 'PATCH',
    headers: {
      ...githubHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      files: {
        [SYNC_FILENAME]: {
          content: JSON.stringify(payload),
        },
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Error al subir sincronización (${res.status})`);
  }
}

function slotStatusWeight(status: SimulationSlot['status']): number {
  if (status === 'completed') return 2;
  if (status === 'in_progress') return 1;
  return 0;
}

function slotActivityScore(slot: SimulationSlot): number {
  const answered = Object.keys(slot.answers ?? {}).length;
  return slotStatusWeight(slot.status) * 10000 + answered;
}

function cycleActivityScore(cycle: CertificationCycle): number {
  return cycle.simulations.reduce((acc, s) => acc + slotActivityScore(s), 0);
}

function samePartitions(a: CertificationCycle, b: CertificationCycle): boolean {
  if (a.simulations.length !== b.simulations.length) return false;
  for (let i = 0; i < a.simulations.length; i++) {
    const sa = a.simulations[i];
    const sb = b.simulations[i];
    if (sa.questionIds.length !== sb.questionIds.length) return false;
    if (sa.questionIds[0] !== sb.questionIds[0]) return false;
  }
  return true;
}

function pickBetterSlot(a: SimulationSlot, b: SimulationSlot): {
  chosen: SimulationSlot;
  fromB: boolean;
  fromA: boolean;
} {
  const tA = Date.parse(a.updatedAt ?? a.completedAt ?? '') || 0;
  const tB = Date.parse(b.updatedAt ?? b.completedAt ?? '') || 0;

  if (tB > tA) {
    return { chosen: b, fromB: true, fromA: false };
  }
  if (tA > tB) {
    return { chosen: a, fromB: false, fromA: true };
  }
  const scoreA = slotActivityScore(a);
  const scoreB = slotActivityScore(b);
  if (scoreB > scoreA) {
    return { chosen: b, fromB: true, fromA: false };
  }
  if (scoreA > scoreB) {
    return { chosen: a, fromB: false, fromA: true };
  }
  return { chosen: a, fromB: false, fromA: false };
}

export interface MergeResult {
  merged: SyncPayload;
  localChanged: boolean;
  remoteNeedsUpdate: boolean;
}

/**
 * Lossless multi-device merge:
 * - History: deduplicated union by attempt ID, sorted newest first.
 * - Custom banks: union by certification ID.
 * - Cycles: higher cycleNumber wins; same cycleNumber merges slot-by-slot if
 *   partitions match, or picks the cycle with higher real progress when a fresh
 *   device initialized an empty random shuffle.
 */
export function mergeSyncPayloads(
  local: SyncPayload,
  remote: SyncPayload
): MergeResult {
  let localChanged = false;
  let remoteNeedsUpdate = false;

  // 1. Merge History (deduplicated union)
  const historyMap = new Map<string, AttemptHistoryEntry>();
  for (const h of local.history) {
    historyMap.set(h.id, h);
  }
  for (const h of remote.history) {
    if (!historyMap.has(h.id)) {
      historyMap.set(h.id, h);
      localChanged = true;
    }
  }
  const remoteHistoryIds = new Set(remote.history.map((h) => h.id));
  for (const h of local.history) {
    if (!remoteHistoryIds.has(h.id)) {
      remoteNeedsUpdate = true;
      break;
    }
  }
  const mergedHistory = Array.from(historyMap.values()).sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt)
  );

  // 2. Merge Custom Banks
  const bankMap = new Map<string, CertificationBank>();
  for (const b of local.customBanks) {
    bankMap.set(b.id, b);
  }
  for (const b of remote.customBanks) {
    if (!bankMap.has(b.id)) {
      bankMap.set(b.id, b);
      localChanged = true;
    }
  }
  const remoteBankIds = new Set(remote.customBanks.map((b) => b.id));
  for (const b of local.customBanks) {
    if (!remoteBankIds.has(b.id)) {
      remoteNeedsUpdate = true;
      break;
    }
  }

  // 3. Merge Cycles
  const allCertIds = new Set([
    ...Object.keys(local.cycles),
    ...Object.keys(remote.cycles),
  ]);
  const mergedCycles: Record<string, CertificationCycle> = {};

  for (const certId of allCertIds) {
    const loc = local.cycles[certId];
    const rem = remote.cycles[certId];

    if (loc && !rem) {
      mergedCycles[certId] = loc;
      remoteNeedsUpdate = true;
      continue;
    }
    if (!loc && rem) {
      mergedCycles[certId] = rem;
      localChanged = true;
      continue;
    }
    if (!loc || !rem) continue;

    if (rem.cycleNumber > loc.cycleNumber) {
      mergedCycles[certId] = rem;
      localChanged = true;
      continue;
    }
    if (loc.cycleNumber > rem.cycleNumber) {
      mergedCycles[certId] = loc;
      remoteNeedsUpdate = true;
      continue;
    }

    // Same cycleNumber
    if (samePartitions(loc, rem)) {
      const mergedSims: SimulationSlot[] = [];
      for (let i = 0; i < loc.simulations.length; i++) {
        const res = pickBetterSlot(loc.simulations[i], rem.simulations[i]);
        mergedSims.push(res.chosen);
        if (res.fromB) localChanged = true;
        if (res.fromA) remoteNeedsUpdate = true;
      }
      mergedCycles[certId] = {
        ...loc,
        updatedAt:
          (rem.updatedAt ?? '') > (loc.updatedAt ?? '')
            ? rem.updatedAt
            : loc.updatedAt,
        simulations: mergedSims,
      };
    } else {
      // Different random shuffles for Cycle #1 (e.g. brand-new device vs active device)
      const locScore = cycleActivityScore(loc);
      const remScore = cycleActivityScore(rem);
      if (remScore > locScore) {
        mergedCycles[certId] = rem;
        localChanged = true;
      } else if (locScore > remScore) {
        mergedCycles[certId] = loc;
        remoteNeedsUpdate = true;
      } else {
        // Both are empty initial cycles: adopt remote so all devices share the same shuffle
        mergedCycles[certId] = rem;
        localChanged = true;
      }
    }
  }

  return {
    merged: {
      version: 1,
      updatedAt: new Date().toISOString(),
      cycles: mergedCycles,
      history: mergedHistory,
      customBanks: Array.from(bankMap.values()),
    },
    localChanged,
    remoteNeedsUpdate,
  };
}

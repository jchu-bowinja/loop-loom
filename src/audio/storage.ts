import type { EngineSettings, InstrumentId, LoopEvent, QuantizeGrid } from '../types';
import { DEFAULT_BPM } from '../types';
import {
  parseSessionJson,
  sessionParseErrorMessage,
  validatePersistedState,
  type SessionParseError,
  type SessionParseResult,
} from './sessionValidation';

const STORAGE_KEY = 'loop-loom-v1';
export const SESSION_EXPORT_VERSION = 1;

export interface PersistedTrack {
  id: number;
  events: LoopEvent[];
  instrumentId: InstrumentId;
  muted: boolean;
  volume: number;
}

export interface PersistedState {
  settings: EngineSettings;
  barCount: number;
  loopLengthSeconds: number;
  quantizeGrid: QuantizeGrid;
  tracks: PersistedTrack[];
}

export interface SessionExport extends PersistedState {
  version: number;
  exportedAt: string;
}

export type StorageSaveError = 'quota_exceeded' | 'unavailable';

export type StorageLoadError = 'corrupt' | 'invalid' | 'unavailable';

const STORAGE_SAVE_MESSAGES: Record<StorageSaveError, string> = {
  quota_exceeded: 'Could not save your session — browser storage is full.',
  unavailable: 'Could not save your session — storage is unavailable.',
};

const STORAGE_LOAD_MESSAGES: Record<StorageLoadError, string> = {
  corrupt: 'Saved session could not be read — starting fresh.',
  invalid: 'Saved session was invalid — starting fresh.',
  unavailable: 'Session storage is unavailable in this browser.',
};

export function storageSaveErrorMessage(error: StorageSaveError): string {
  return STORAGE_SAVE_MESSAGES[error];
}

export function storageLoadErrorMessage(error: StorageLoadError): string {
  return STORAGE_LOAD_MESSAGES[error];
}

export { sessionParseErrorMessage, type SessionParseError, type SessionParseResult };

export function loadPersistedState():
  | { ok: true; state: PersistedState }
  | { ok: false; error: StorageLoadError } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ok: false, error: 'unavailable' };

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { ok: false, error: 'corrupt' };
    }

    const result = validatePersistedState(parsed);
    if (!result.ok) {
      return { ok: false, error: 'invalid' };
    }

    result.state.settings.bpm = result.state.settings.bpm ?? DEFAULT_BPM;
    return { ok: true, state: result.state };
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}

export function savePersistedState(state: PersistedState): { ok: true } | { ok: false; error: StorageSaveError } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (error) {
    if (
      error instanceof DOMException &&
      (error.name === 'QuotaExceededError' || error.code === 22)
    ) {
      return { ok: false, error: 'quota_exceeded' };
    }
    return { ok: false, error: 'unavailable' };
  }
}

export function clearPersistedState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function serializeSession(state: PersistedState): string {
  const payload: SessionExport = {
    ...state,
    version: SESSION_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseSession(json: string): SessionParseResult {
  return parseSessionJson(json);
}

export function downloadSession(json: string, filename?: string): void {
  const name =
    filename ??
    `loop-loom-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

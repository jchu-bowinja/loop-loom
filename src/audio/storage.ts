import type { EngineSettings, InstrumentId, LoopEvent, QuantizeGrid } from '../types';
import { DEFAULT_BPM } from '../types';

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

export function loadPersistedState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedState;
    if (!parsed.settings || !Array.isArray(parsed.tracks)) return null;
    parsed.settings.bpm = parsed.settings.bpm ?? DEFAULT_BPM;
    parsed.quantizeGrid = parsed.quantizeGrid ?? 'off';
    return parsed;
  } catch {
    return null;
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota or private browsing — ignore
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

export function parseSession(json: string): PersistedState | null {
  try {
    const parsed = JSON.parse(json) as SessionExport;
    if (!parsed.settings || !Array.isArray(parsed.tracks)) return null;
    if (parsed.version !== undefined && parsed.version > SESSION_EXPORT_VERSION) {
      return null;
    }
    parsed.settings.bpm = parsed.settings.bpm ?? DEFAULT_BPM;
    parsed.quantizeGrid = parsed.quantizeGrid ?? 'off';
    return {
      settings: parsed.settings,
      barCount: parsed.barCount ?? 4,
      loopLengthSeconds: parsed.loopLengthSeconds ?? 0,
      quantizeGrid: parsed.quantizeGrid,
      tracks: parsed.tracks,
    };
  } catch {
    return null;
  }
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

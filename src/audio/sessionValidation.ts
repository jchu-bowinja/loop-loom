import type {
  ArpPattern,
  ArpRate,
  ChordDegree,
  DelaySetting,
  EngineSettings,
  InstrumentId,
  JoystickMod,
  Key,
  LoopEvent,
  PlayMode,
  QuantizeGrid,
  StrumSpeed,
} from '../types';
import {
  ARP_PATTERNS,
  ARP_RATES,
  DEFAULT_BPM,
  DELAY_SETTINGS,
  INSTRUMENTS,
  KEYS,
  MAX_LOOP_SECONDS,
  MAX_TRACKS,
  PLAY_MODES,
  QUANTIZE_GRIDS,
  STRUM_SPEEDS,
} from '../types';
import type { PersistedState, PersistedTrack, SessionExport } from './storage';
import { SESSION_EXPORT_VERSION } from './storage';

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export type SessionParseError =
  | 'invalid_json'
  | 'too_large'
  | 'unsupported_version'
  | 'missing_settings'
  | 'missing_tracks'
  | 'invalid_settings'
  | 'invalid_tracks'
  | 'invalid_events';

const SESSION_PARSE_MESSAGES: Record<SessionParseError, string> = {
  invalid_json: 'Could not read that file — invalid JSON.',
  too_large: 'That file is too large to import.',
  unsupported_version: 'This session was saved with a newer version of Loop Loom.',
  missing_settings: 'Invalid session — settings are missing.',
  missing_tracks: 'Invalid session — track data is missing.',
  invalid_settings: 'Invalid session — settings contain unsupported values.',
  invalid_tracks: 'Invalid session — track data is malformed.',
  invalid_events: 'Invalid session — loop events are malformed.',
};

export function sessionParseErrorMessage(error: SessionParseError): string {
  return SESSION_PARSE_MESSAGES[error];
}

export type SessionParseResult =
  | { ok: true; state: PersistedState }
  | { ok: false; error: SessionParseError };

const VALID_DEGREES = new Set<ChordDegree>([1, 2, 3, 4, 5, 6, 7]);
const VALID_MODS = new Set<JoystickMod>([
  'base',
  'majMin',
  'dom7',
  'maj7',
  'add9',
  'sus4',
  'sixSus2',
  'dim',
  'aug',
]);
const VALID_PLAY_MODES = new Set<PlayMode>(PLAY_MODES.map((m) => m.id));
const VALID_STRUM = new Set<StrumSpeed>(STRUM_SPEEDS);
const VALID_ARP_PATTERNS = new Set<ArpPattern>(ARP_PATTERNS.map((p) => p.id));
const VALID_ARP_RATES = new Set<ArpRate>(ARP_RATES);
const VALID_INSTRUMENTS = new Set<InstrumentId>(INSTRUMENTS.map((i) => i.id));
const VALID_KEYS = new Set<Key>(KEYS);
const VALID_DELAY = new Set<DelaySetting>(DELAY_SETTINGS);
const VALID_QUANTIZE = new Set<QuantizeGrid>(QUANTIZE_GRIDS);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function validateLoopEvent(value: unknown, loopLengthSeconds: number): LoopEvent | null {
  if (!isRecord(value)) return null;
  if (!isFiniteNumber(value.time) || value.time < 0) return null;
  if (loopLengthSeconds > 0 && value.time > loopLengthSeconds) return null;
  if (!VALID_DEGREES.has(value.degree as ChordDegree)) return null;
  if (!VALID_MODS.has(value.mod as JoystickMod)) return null;
  if (value.type !== 'on' && value.type !== 'off') return null;

  const event: LoopEvent = {
    time: value.time,
    degree: value.degree as ChordDegree,
    mod: value.mod as JoystickMod,
    type: value.type,
  };

  if (value.playMode !== undefined) {
    if (!VALID_PLAY_MODES.has(value.playMode as PlayMode)) return null;
    event.playMode = value.playMode as PlayMode;
  }
  if (value.strumSpeed !== undefined) {
    if (!VALID_STRUM.has(value.strumSpeed as StrumSpeed)) return null;
    event.strumSpeed = value.strumSpeed as StrumSpeed;
  }
  if (value.arpPattern !== undefined) {
    if (!VALID_ARP_PATTERNS.has(value.arpPattern as ArpPattern)) return null;
    event.arpPattern = value.arpPattern as ArpPattern;
  }
  if (value.arpRate !== undefined) {
    if (!VALID_ARP_RATES.has(value.arpRate as ArpRate)) return null;
    event.arpRate = value.arpRate as ArpRate;
  }
  if (value.kind !== undefined) {
    if (value.kind !== 'chord' && value.kind !== 'drum') return null;
    event.kind = value.kind;
  }

  return event;
}

function validateSettings(value: unknown): EngineSettings | null {
  if (!isRecord(value)) return null;
  if (!VALID_KEYS.has(value.key as Key)) return null;
  if (!isFiniteNumber(value.octave) || value.octave < -2 || value.octave > 2) return null;
  if (!VALID_INSTRUMENTS.has(value.instrumentId as InstrumentId)) return null;
  if (!isFiniteNumber(value.bpm) || value.bpm < 40 || value.bpm > 300) return null;
  if (!VALID_PLAY_MODES.has(value.playMode as PlayMode)) return null;
  if (!VALID_STRUM.has(value.strumSpeed as StrumSpeed)) return null;
  if (!VALID_ARP_PATTERNS.has(value.arpPattern as ArpPattern)) return null;
  if (!VALID_ARP_RATES.has(value.arpRate as ArpRate)) return null;
  if (typeof value.reverbOn !== 'boolean') return null;
  if (!VALID_DELAY.has(value.delaySetting as DelaySetting)) return null;

  return {
    key: value.key as Key,
    octave: value.octave,
    instrumentId: value.instrumentId as InstrumentId,
    bpm: value.bpm,
    playMode: value.playMode as PlayMode,
    strumSpeed: value.strumSpeed as StrumSpeed,
    arpPattern: value.arpPattern as ArpPattern,
    arpRate: value.arpRate as ArpRate,
    reverbOn: value.reverbOn,
    delaySetting: value.delaySetting as DelaySetting,
  };
}

function validateTrack(value: unknown, loopLengthSeconds: number): PersistedTrack | null {
  if (!isRecord(value)) return null;
  if (!isFiniteNumber(value.id) || value.id < 0 || value.id >= MAX_TRACKS) return null;
  if (!Array.isArray(value.events)) return null;
  if (!VALID_INSTRUMENTS.has(value.instrumentId as InstrumentId)) return null;
  if (typeof value.muted !== 'boolean') return null;
  if (!isFiniteNumber(value.volume) || value.volume < 0 || value.volume > 1) return null;

  const events: LoopEvent[] = [];
  for (const raw of value.events) {
    const event = validateLoopEvent(raw, loopLengthSeconds);
    if (!event) return null;
    events.push(event);
  }

  return {
    id: value.id,
    events,
    instrumentId: value.instrumentId as InstrumentId,
    muted: value.muted,
    volume: value.volume,
  };
}

export function validatePersistedState(raw: unknown): SessionParseResult {
  if (!isRecord(raw)) {
    return { ok: false, error: 'invalid_json' };
  }

  const version = raw.version;
  if (version !== undefined && (!isFiniteNumber(version) || version > SESSION_EXPORT_VERSION)) {
    return { ok: false, error: 'unsupported_version' };
  }

  if (!raw.settings) {
    return { ok: false, error: 'missing_settings' };
  }
  if (!Array.isArray(raw.tracks)) {
    return { ok: false, error: 'missing_tracks' };
  }

  const settings = validateSettings(raw.settings);
  if (!settings) {
    return { ok: false, error: 'invalid_settings' };
  }

  const barCount = isFiniteNumber(raw.barCount) ? Math.max(0, Math.min(8, raw.barCount)) : 4;
  const loopLengthSeconds = isFiniteNumber(raw.loopLengthSeconds)
    ? Math.max(0, Math.min(MAX_LOOP_SECONDS, raw.loopLengthSeconds))
    : 0;
  const quantizeGrid = VALID_QUANTIZE.has(raw.quantizeGrid as QuantizeGrid)
    ? (raw.quantizeGrid as QuantizeGrid)
    : 'off';

  if (raw.tracks.length !== MAX_TRACKS) {
    return { ok: false, error: 'invalid_tracks' };
  }

  const tracks: PersistedTrack[] = [];
  for (let i = 0; i < MAX_TRACKS; i++) {
    const track = validateTrack(raw.tracks[i], loopLengthSeconds);
    if (!track || track.id !== i) {
      return { ok: false, error: 'invalid_tracks' };
    }
    tracks.push(track);
  }

  return {
    ok: true,
    state: {
      settings,
      barCount,
      loopLengthSeconds,
      quantizeGrid,
      tracks,
    },
  };
}

export function parseSessionJson(json: string): SessionParseResult {
  if (json.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'too_large' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json) as SessionExport;
  } catch {
    return { ok: false, error: 'invalid_json' };
  }

  const result = validatePersistedState(parsed);
  if (!result.ok) return result;

  result.state.settings.bpm = result.state.settings.bpm ?? DEFAULT_BPM;
  return result;
}

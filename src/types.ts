export type ChordDegree = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type Key =
  | 'C'
  | 'C#'
  | 'D'
  | 'D#'
  | 'E'
  | 'F'
  | 'F#'
  | 'G'
  | 'G#'
  | 'A'
  | 'A#'
  | 'B';

export type JoystickMod =
  | 'base'
  | 'majMin'
  | 'dom7'
  | 'maj7'
  | 'add9'
  | 'sus4'
  | 'sixSus2'
  | 'dim'
  | 'aug';

export type JoystickDirection =
  | 'base'
  | 'up'
  | 'up-right'
  | 'right'
  | 'down-right'
  | 'down'
  | 'down-left'
  | 'left'
  | 'up-left';

export type InstrumentId =
  | 'piano'
  | 'fmEPiano'
  | 'strings'
  | 'saw'
  | 'vibraphone'
  | 'harp';

export type LooperState = 'off' | 'waiting' | 'syncing' | 'countIn' | 'record' | 'loop';

export type TrackState = 'empty' | 'playing' | 'recording' | 'waiting';

export type LoopEventKind = 'chord' | 'drum';

export interface LoopEvent {
  kind?: LoopEventKind;
  time: number;
  degree: ChordDegree;
  mod: JoystickMod;
  type: 'on' | 'off';
  playMode?: PlayMode;
  strumSpeed?: StrumSpeed;
  arpPattern?: ArpPattern;
  arpRate?: ArpRate;
}

export interface LoopTrack {
  id: number;
  events: LoopEvent[];
  instrumentId: InstrumentId;
  muted: boolean;
  volume: number;
  state: TrackState;
}

export type PlayMode = 'play' | 'strum' | 'arp' | 'lead' | 'drone' | 'drum';

export type StrumSpeed = 'slow' | 'medium' | 'fast';

export type ArpPattern = 'up' | 'down' | 'upDown';

export type ArpRate = '1/4' | '1/8' | '1/16';

export type DelaySetting = 'off' | '1/4' | '1/8' | '1/16';

export type QuantizeGrid = 'off' | '1/8' | '1/16';

export interface EngineSettings {
  key: Key;
  octave: number;
  instrumentId: InstrumentId;
  bpm: number;
  playMode: PlayMode;
  strumSpeed: StrumSpeed;
  arpPattern: ArpPattern;
  arpRate: ArpRate;
  reverbOn: boolean;
  delaySetting: DelaySetting;
}

export interface ActiveProjectInfo {
  id: string;
  name: string;
  updatedAt: string;
}

export interface EngineSnapshot {
  settings: EngineSettings;
  looperState: LooperState;
  tracks: LoopTrack[];
  currentTrackIndex: number;
  barCount: number;
  loopLengthSeconds: number;
  displayChord: string | null;
  quantizeGrid: QuantizeGrid;
  canUndo: boolean;
  audioReady: boolean;
  activeProject: ActiveProjectInfo | null;
  lastSavedAt: string | null;
}

export const KEYS: Key[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

export const INSTRUMENTS: { id: InstrumentId; label: string }[] = [
  { id: 'piano', label: 'Piano' },
  { id: 'fmEPiano', label: 'FM E.Piano' },
  { id: 'strings', label: 'Strings' },
  { id: 'saw', label: 'Saw' },
  { id: 'vibraphone', label: 'Vibraphone' },
  { id: 'harp', label: 'Harp' },
];

export const CHORD_LAYOUT: ChordDegree[][] = [
  [2, 4, 6],
  [1, 3, 5, 7],
];

export const DIRECTION_TO_MOD: Record<JoystickDirection, JoystickMod> = {
  base: 'base',
  up: 'majMin',
  'up-right': 'dom7',
  right: 'maj7',
  'down-right': 'add9',
  down: 'sus4',
  'down-left': 'sixSus2',
  left: 'dim',
  'up-left': 'aug',
};

/** 3×3 mod key layout: Q W E / A S D / Z X C */
export const MOD_KEY_TO_DIRECTION: Record<string, JoystickDirection> = {
  KeyQ: 'up-left',
  KeyW: 'up',
  KeyE: 'up-right',
  KeyA: 'left',
  KeyD: 'right',
  KeyZ: 'down-left',
  KeyX: 'down',
  KeyC: 'down-right',
};

export const MOD_KEY_CODES = new Set([...Object.keys(MOD_KEY_TO_DIRECTION), 'KeyS']);

export const KEY_TO_DEGREE: Record<string, ChordDegree> = {
  u: 2,
  i: 4,
  o: 6,
  j: 1,
  k: 3,
  l: 5,
  ';': 7,
};

export const DEGREE_TO_KEY: Record<ChordDegree, string> = {
  1: 'J',
  2: 'U',
  3: 'K',
  4: 'I',
  5: 'L',
  6: 'O',
  7: ';',
};
export const MAX_TRACKS = 6;
export const MAX_LOOP_SECONDS = 20;
export const DEFAULT_BPM = 120;

/** Number row + numpad: 1–6 select looper tracks T1–T6 */
export const DIGIT_TO_TRACK: Record<string, number> = {
  Digit1: 0,
  Digit2: 1,
  Digit3: 2,
  Digit4: 3,
  Digit5: 4,
  Digit6: 5,
  Numpad1: 0,
  Numpad2: 1,
  Numpad3: 2,
  Numpad4: 3,
  Numpad5: 4,
  Numpad6: 5,
};

export const PLAY_MODES: { id: PlayMode; label: string; description: string }[] = [
  { id: 'play', label: 'Play', description: 'Full chord on press' },
  { id: 'strum', label: 'Strum', description: 'Notes roll like guitar' },
  { id: 'arp', label: 'Arp', description: 'Arpeggiated pattern synced to BPM' },
  { id: 'lead', label: 'Lead', description: 'Root note only, one at a time' },
  { id: 'drone', label: 'Drone', description: 'Sustain until you switch chord' },
  { id: 'drum', label: 'Drums', description: 'Each pad triggers a drum sound' },
];

export const STRUM_SPEEDS: StrumSpeed[] = ['slow', 'medium', 'fast'];

export const ARP_PATTERNS: { id: ArpPattern; label: string }[] = [
  { id: 'up', label: 'Up' },
  { id: 'down', label: 'Down' },
  { id: 'upDown', label: 'Up/Down' },
];

export const ARP_RATES: ArpRate[] = ['1/4', '1/8', '1/16'];

export const DELAY_SETTINGS: DelaySetting[] = ['off', '1/4', '1/8', '1/16'];

export const QUANTIZE_GRIDS: QuantizeGrid[] = ['off', '1/8', '1/16'];

export const QUANTIZE_LABELS: Record<QuantizeGrid, string> = {
  off: 'Off',
  '1/8': '1/8',
  '1/16': '1/16',
};

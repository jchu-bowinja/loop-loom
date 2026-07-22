import * as Tone from 'tone';
import { extractProgression } from './autoBass';
import { getChordNotes } from './chords';
import { DRUM_LABELS, DRUM_PAD_MAP, triggerDrum } from './drums';
import { EffectsChain } from './effects';
import { createInstrument } from './instruments';
import { Metronome } from './metronome';
import {
  applyPlaybackEvent,
  expandLoopEvents,
  migrateLoopEvent,
} from './loopPlayback';
import {
  ARP_SUBDIVISION,
  buildArpSequence,
  strumNotes,
} from './playModes';
import { getLooperAdvanceAction } from './looperStateMachine';
import {
  createProject,
  getActiveProjectId,
  listProjects,
  loadProject,
  renameProject,
  saveProject,
  setActiveProjectId,
  type ProjectMeta,
} from './projects';
import { quantizeLoopEvents } from './quantize';
import {
  downloadSession,
  loadPersistedState,
  parseSession,
  savePersistedState,
  serializeSession,
  storageLoadErrorMessage,
  storageSaveErrorMessage,
  type PersistedState,
  type SessionParseResult,
} from './storage';
import type {
  ArpPattern,
  ChordDegree,
  DelaySetting,
  EngineSettings,
  EngineSnapshot,
  InstrumentId,
  LoopEvent,
  LoopTrack,
  LooperState,
  PlayMode,
  QuantizeGrid,
  StrumSpeed,
} from '../types';
import {
  ARP_PATTERNS,
  ARP_RATES,
  DEFAULT_BPM,
  DELAY_SETTINGS,
  MAX_LOOP_SECONDS,
  MAX_TRACKS,
  PLAY_MODES,
  QUANTIZE_GRIDS,
  STRUM_SPEEDS,
} from '../types';

type StateListener = (snapshot: EngineSnapshot) => void;
type NoticeListener = (message: string, variant: 'info' | 'error' | 'success') => void;

export type EngineStartResult = { ok: true } | { ok: false; error: string };

function createEmptyTrack(id: number): LoopTrack {
  return {
    id,
    events: [],
    instrumentId: 'piano',
    muted: false,
    volume: 0.8,
    state: 'empty',
  };
}

const ALL_DEGREES: ChordDegree[] = [1, 2, 3, 4, 5, 6, 7];

export class AudioEngine {
  private listeners = new Set<StateListener>();
  private noticeListener: NoticeListener | null = null;
  private audioReady = false;
  private masterGain: Tone.Gain;
  private effects: EffectsChain;
  private liveGain: Tone.Gain;
  private degreeSynths = new Map<ChordDegree, ReturnType<typeof createInstrument>>();
  private metronome: Metronome;
  private trackGains: Tone.Gain[] = [];
  private trackSynths: ReturnType<typeof createInstrument>[] = [];
  private trackParts: (Tone.Part | null)[] = [];
  private tracks: LoopTrack[] = Array.from({ length: MAX_TRACKS }, (_, i) =>
    createEmptyTrack(i),
  );

  private settings: EngineSettings = {
    key: 'C',
    octave: 0,
    instrumentId: 'piano',
    bpm: DEFAULT_BPM,
    playMode: 'play',
    strumSpeed: 'medium',
    arpPattern: 'up',
    arpRate: '1/8',
    reverbOn: false,
    delaySetting: 'off',
  };

  private looperState: LooperState = 'off';
  private currentTrackIndex = 0;
  private barCount = 4;
  private quantizeGrid: QuantizeGrid = 'off';
  private loopLengthSeconds = 0;
  private displayChord: string | null = null;
  private undoSnapshot: PersistedState | null = null;
  private activeProjectId: string | null = getActiveProjectId();
  private lastSavedAt: string | null = null;

  private activeDegrees = new Map<ChordDegree, string[]>();
  private activeMods = new Map<ChordDegree, LoopEvent['mod']>();
  private pressToken = new Map<ChordDegree, number>();
  private arpSequences = new Map<ChordDegree, Tone.Sequence>();
  private recordingEvents: LoopEvent[] = [];
  private recordStartTransportTime = 0;
  private syncLoopStartHandler: (() => void) | null = null;
  private stopLoopStartHandler: (() => void) | null = null;
  private fixedLengthCallbackId: number | null = null;

  constructor() {
    this.effects = new EffectsChain();
    this.masterGain = new Tone.Gain(1).connect(this.effects.input);
    this.liveGain = new Tone.Gain(1).connect(this.masterGain);
    this.initDegreeSynths('piano');
    this.metronome = new Metronome(this.masterGain);

    for (let i = 0; i < MAX_TRACKS; i++) {
      const gain = new Tone.Gain(0.8).connect(this.masterGain);
      this.trackGains.push(gain);
      this.trackSynths.push(createInstrument('piano', gain));
      this.trackParts.push(null);
    }

    this.restorePersistedState();
  }

  private restorePersistedState(): void {
    if (this.activeProjectId) {
      const projectState = loadProject(this.activeProjectId);
      if (projectState) {
        this.applyPersistedState(projectState, false);
        return;
      }
      this.activeProjectId = null;
      setActiveProjectId(null);
    }

    const loaded = loadPersistedState();
    if (!loaded.ok) {
      if (loaded.error !== 'unavailable') {
        this.emitNotice(storageLoadErrorMessage(loaded.error), 'error');
      }
      return;
    }
    this.applyPersistedState(loaded.state, false);
  }

  private getActiveProjectMeta(): ProjectMeta | null {
    if (!this.activeProjectId) return null;
    return listProjects().find((p) => p.id === this.activeProjectId) ?? null;
  }

  private getPersistedState(): PersistedState {
    return {
      settings: { ...this.settings },
      barCount: this.barCount,
      loopLengthSeconds: this.loopLengthSeconds,
      quantizeGrid: this.quantizeGrid,
      tracks: this.tracks.map(({ id, events, instrumentId, muted, volume }) => ({
        id,
        events: events.map((e) => ({ ...e })),
        instrumentId,
        muted,
        volume,
      })),
    };
  }

  private applyPersistedState(state: PersistedState, save = true): void {
    this.settings = { ...this.settings, ...state.settings };
    this.barCount = state.barCount;
    this.loopLengthSeconds = state.loopLengthSeconds;
    this.quantizeGrid = state.quantizeGrid ?? 'off';
    this.tracks = state.tracks.map((t, i) => ({
      ...createEmptyTrack(i),
      ...t,
      events: t.events.map(migrateLoopEvent),
      state: t.events.length > 0 ? ('empty' as const) : ('empty' as const),
    }));
    this.effects.setReverb(this.settings.reverbOn);
    this.effects.setDelay(this.settings.delaySetting);
    this.replaceLiveSynth(this.settings.instrumentId);
    Tone.getTransport().bpm.value = this.settings.bpm;

    this.clearSyncCallback();
    this.clearFixedLengthCallback();
    for (let i = 0; i < MAX_TRACKS; i++) this.disposeTrackPart(i);

    const hasLoops =
      this.loopLengthSeconds > 0 && this.tracks.some((t) => t.events.length > 0);
    if (hasLoops && this.audioReady) {
      this.looperState = 'loop';
      for (const t of this.tracks) {
        t.state = t.events.length > 0 ? 'playing' : 'empty';
      }
      this.currentTrackIndex = this.findNextEmptyTrack();
      this.setupTransportLoop();
      this.rebuildAllParts();
      if (Tone.getTransport().state !== 'started') {
        Tone.getTransport().start();
      }
    } else if (!hasLoops) {
      this.looperState = 'off';
      this.stopTransport();
    }

    if (save) this.persistState();
  }

  private captureUndo(): void {
    this.undoSnapshot = this.getPersistedState();
  }

  private persistState(): void {
    const state = this.getPersistedState();
    const legacy = savePersistedState(state);
    if (!legacy.ok) {
      this.emitNotice(storageSaveErrorMessage(legacy.error), 'error');
    }

    const meta = this.getActiveProjectMeta();
    if (this.activeProjectId && meta) {
      const saved = saveProject(this.activeProjectId, meta.name, state);
      if (!saved.ok) {
        this.emitNotice('Could not save project — storage may be full.', 'error');
      } else {
        this.lastSavedAt = new Date().toISOString();
      }
    }
  }

  createNamedProject(name: string): boolean {
    const trimmed = name.trim();
    if (!trimmed) return false;
    const result = createProject(trimmed, this.getPersistedState());
    if (!result.ok) {
      this.emitNotice('Could not create project.', 'error');
      return false;
    }
    this.activeProjectId = getActiveProjectId();
    this.lastSavedAt = new Date().toISOString();
    this.notify();
    return true;
  }

  loadNamedProject(id: string): boolean {
    const state = loadProject(id);
    if (!state) {
      this.emitNotice('Project could not be loaded.', 'error');
      return false;
    }
    this.activeProjectId = id;
    setActiveProjectId(id);
    this.applyPersistedState(state);
    this.notify();
    return true;
  }

  renameActiveProject(name: string): boolean {
    if (!this.activeProjectId) return false;
    const trimmed = name.trim();
    if (!trimmed) return false;
    renameProject(this.activeProjectId, trimmed);
    this.notify();
    return true;
  }

  getPersistedStatePublic(): PersistedState {
    return this.getPersistedState();
  }

  applyStarterProgression(degrees: number[]): boolean {
    const valid = degrees.filter((d) => d >= 1 && d <= 7) as ChordDegree[];
    if (valid.length === 0) return false;

    if (this.loopLengthSeconds <= 0) {
      this.emitNotice('Arm the looper and set bars before applying a starter.', 'info');
      return false;
    }

    this.captureUndo();
    const step = this.loopLengthSeconds / valid.length;
    const events: LoopEvent[] = [];

    for (let i = 0; i < valid.length; i++) {
      const degree = valid[i];
      const start = i * step;
      const end = i === valid.length - 1 ? this.loopLengthSeconds : (i + 1) * step;
      events.push({
        kind: 'chord',
        time: start,
        degree,
        mod: 'base',
        type: 'on',
        playMode: 'play',
      });
      events.push({
        kind: 'chord',
        time: Math.max(start + 0.05, end - 0.05),
        degree,
        mod: 'base',
        type: 'off',
        playMode: 'play',
      });
    }

    const track = this.tracks[this.currentTrackIndex];
    track.events = events;
    track.state =
      this.looperState === 'loop' ? 'playing' : events.length > 0 ? 'waiting' : 'empty';
    this.persistState();
    if (this.looperState === 'loop') {
      this.rebuildAllParts();
    }
    this.notify();
    this.emitNotice('Starter progression added to current track.', 'success');
    return true;
  }

  applyAutoBassLayer(): boolean {
    const source = this.tracks.find(
      (t) =>
        t.events.length > 0 &&
        t.events.some((e) => e.type === 'on' && (e.kind ?? 'chord') !== 'drum'),
    );
    if (!source) {
      this.emitNotice('Record a chord loop first.', 'info');
      return false;
    }
    if (this.loopLengthSeconds <= 0) {
      this.emitNotice('Set loop length before adding bass.', 'info');
      return false;
    }

    const emptyIndex = this.tracks.findIndex((t) => t.events.length === 0);
    if (emptyIndex === -1) {
      this.emitNotice('No empty track available for bass.', 'info');
      return false;
    }

    this.captureUndo();
    const progression = extractProgression(source.events, this.settings.key);
    const events: LoopEvent[] = [];

    for (let i = 0; i < progression.length; i++) {
      const step = progression[i];
      const endTime = progression[i + 1]?.time ?? this.loopLengthSeconds;
      events.push({
        kind: 'chord',
        time: step.time,
        degree: step.degree,
        mod: 'base',
        type: 'on',
        playMode: 'lead',
      });
      events.push({
        kind: 'chord',
        time: Math.max(step.time + 0.05, endTime - 0.05),
        degree: step.degree,
        mod: 'base',
        type: 'off',
        playMode: 'lead',
      });
    }

    const track = this.tracks[emptyIndex];
    track.instrumentId = 'strings';
    track.events = events;
    track.state =
      this.looperState === 'loop' ? 'playing' : events.length > 0 ? 'waiting' : 'empty';
    this.replaceTrackSynth(emptyIndex, track.instrumentId);
    this.persistState();
    if (this.looperState === 'loop') {
      this.rebuildAllParts();
    }
    this.notify();
    this.emitNotice('Auto-bass added to next empty track.', 'success');
    return true;
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  setNoticeListener(listener: NoticeListener | null): void {
    this.noticeListener = listener;
  }

  private emitNotice(message: string, variant: 'info' | 'error' | 'success' = 'info'): void {
    this.noticeListener?.(message, variant);
  }

  private notify(): void {
    const snapshot = this.getSnapshot();
    requestAnimationFrame(() => {
      for (const listener of this.listeners) {
        listener(snapshot);
      }
    });
  }

  getSnapshot(): EngineSnapshot {
    return {
      settings: { ...this.settings },
      looperState: this.looperState,
      tracks: this.tracks.map((t) => ({ ...t, events: [...t.events] })),
      currentTrackIndex: this.currentTrackIndex,
      barCount: this.barCount,
      loopLengthSeconds: this.loopLengthSeconds,
      displayChord: this.displayChord,
      quantizeGrid: this.quantizeGrid,
      canUndo: this.undoSnapshot !== null,
      audioReady: this.audioReady,
      activeProject: this.getActiveProjectMeta(),
      lastSavedAt: this.lastSavedAt,
    };
  }

  async start(): Promise<EngineStartResult> {
    try {
      await Tone.start();
      await this.effects.init();
    } catch {
      return {
        ok: false,
        error: 'Audio could not start. Check browser permissions and try again.',
      };
    }

    Tone.getTransport().bpm.value = this.settings.bpm;
    this.audioReady = true;

    const hasLoops =
      this.loopLengthSeconds > 0 && this.tracks.some((t) => t.events.length > 0);
    if (hasLoops) {
      this.looperState = 'loop';
      for (const t of this.tracks) {
        t.state = t.events.length > 0 ? 'playing' : 'empty';
      }
      this.setupTransportLoop();
      this.rebuildAllParts();
      Tone.getTransport().start();
    }

    this.notify();
    return { ok: true };
  }

  setKey(key: EngineSettings['key']): void {
    this.settings.key = key;
    if (this.looperState === 'loop') this.rebuildAllParts();
    this.persistState();
    this.notify();
  }

  setOctave(octave: number): void {
    this.settings.octave = Math.max(-2, Math.min(2, octave));
    if (this.looperState === 'loop') this.rebuildAllParts();
    this.persistState();
    this.notify();
  }

  setInstrument(instrumentId: InstrumentId): void {
    this.setTrackInstrument(this.currentTrackIndex, instrumentId);
  }

  setTrackInstrument(trackIndex: number, instrumentId: InstrumentId): void {
    if (trackIndex < 0 || trackIndex >= MAX_TRACKS) return;
    this.tracks[trackIndex].instrumentId = instrumentId;
    if (trackIndex === this.currentTrackIndex) {
      this.settings.instrumentId = instrumentId;
      this.replaceLiveSynth(instrumentId);
    }
    if (this.tracks[trackIndex].events.length > 0) {
      this.replaceTrackSynth(trackIndex, instrumentId);
      if (this.looperState === 'loop') this.rebuildAllParts();
    }
    this.persistState();
    this.notify();
  }

  cycleTrackInstrument(trackIndex: number): void {
    const ids: InstrumentId[] = [
      'piano',
      'fmEPiano',
      'strings',
      'saw',
      'vibraphone',
      'harp',
    ];
    const current = this.tracks[trackIndex].instrumentId;
    const idx = ids.indexOf(current);
    this.setTrackInstrument(trackIndex, ids[(idx + 1) % ids.length]);
  }

  cycleInstrument(): void {
    const ids: InstrumentId[] = [
      'piano',
      'fmEPiano',
      'strings',
      'saw',
      'vibraphone',
      'harp',
    ];
    const idx = ids.indexOf(this.settings.instrumentId);
    const next = ids[(idx + 1) % ids.length];
    this.setInstrument(next);
  }

  setBpm(bpm: number): void {
    this.settings.bpm = Math.max(40, Math.min(300, bpm));
    Tone.getTransport().bpm.value = this.settings.bpm;
    if (this.looperState === 'loop') this.rebuildAllParts();
    this.persistState();
    this.notify();
  }

  cyclePlayMode(): void {
    const modes = PLAY_MODES.map((m) => m.id);
    const idx = modes.indexOf(this.settings.playMode);
    this.setPlayMode(modes[(idx + 1) % modes.length]);
  }

  setPlayMode(mode: PlayMode): void {
    this.settings.playMode = mode;
    this.releaseAll();
    this.persistState();
    this.notify();
  }

  cycleStrumSpeed(): void {
    const idx = STRUM_SPEEDS.indexOf(this.settings.strumSpeed);
    this.settings.strumSpeed = STRUM_SPEEDS[(idx + 1) % STRUM_SPEEDS.length];
    this.persistState();
    this.notify();
  }

  setStrumSpeed(speed: StrumSpeed): void {
    this.settings.strumSpeed = speed;
    this.persistState();
    this.notify();
  }

  cycleArpPattern(): void {
    const idx = ARP_PATTERNS.findIndex((p) => p.id === this.settings.arpPattern);
    this.settings.arpPattern = ARP_PATTERNS[(idx + 1) % ARP_PATTERNS.length].id;
    this.persistState();
    this.notify();
  }

  setArpPattern(pattern: ArpPattern): void {
    this.settings.arpPattern = pattern;
    this.persistState();
    this.notify();
  }

  cycleArpRate(): void {
    const idx = ARP_RATES.indexOf(this.settings.arpRate);
    this.settings.arpRate = ARP_RATES[(idx + 1) % ARP_RATES.length];
    this.persistState();
    this.notify();
  }

  toggleReverb(): void {
    this.settings.reverbOn = !this.settings.reverbOn;
    this.effects.setReverb(this.settings.reverbOn);
    this.persistState();
    this.notify();
  }

  cycleDelay(): void {
    const idx = DELAY_SETTINGS.indexOf(this.settings.delaySetting);
    this.settings.delaySetting = DELAY_SETTINGS[(idx + 1) % DELAY_SETTINGS.length];
    this.effects.setDelay(this.settings.delaySetting);
    this.persistState();
    this.notify();
  }

  setDelay(setting: DelaySetting): void {
    this.settings.delaySetting = setting;
    this.effects.setDelay(setting);
    this.persistState();
    this.notify();
  }

  adjustBarCount(delta: number): void {
    if (this.looperState !== 'waiting') return;
    this.barCount = Math.max(0, Math.min(8, this.barCount + delta));
    this.persistState();
    this.notify();
  }

  cycleQuantizeGrid(): void {
    const idx = QUANTIZE_GRIDS.indexOf(this.quantizeGrid);
    this.quantizeGrid = QUANTIZE_GRIDS[(idx + 1) % QUANTIZE_GRIDS.length];
    this.persistState();
    this.notify();
  }

  undoLastChange(): void {
    if (!this.undoSnapshot) return;
    const snapshot = this.undoSnapshot;
    this.undoSnapshot = null;
    this.applyPersistedState(snapshot);
    this.notify();
  }

  replaceCurrentTrack(): void {
    if (
      this.looperState === 'record' ||
      this.looperState === 'syncing' ||
      this.looperState === 'countIn'
    ) {
      return;
    }

    const track = this.tracks[this.currentTrackIndex];
    if (track.events.length === 0) {
      if (this.looperState === 'loop') {
        this.armNextLayer();
      }
      return;
    }

    this.captureUndo();
    this.disposeTrackPart(this.currentTrackIndex);
    track.events = [];
    track.state = 'empty';

    const anyContent = this.tracks.some((t) => t.events.length > 0);
    if (!anyContent) {
      this.clearAllTracksWithoutUndo();
      return;
    }

    this.settings.instrumentId = track.instrumentId;
    this.replaceLiveSynth(this.settings.instrumentId);
    this.resetTrackStates(this.currentTrackIndex, 'waiting');
    this.armRecording();
  }

  exportSession(): string {
    return serializeSession(this.getPersistedState());
  }

  downloadSessionFile(): void {
    downloadSession(this.exportSession());
  }

  importSession(json: string): SessionParseResult {
    const parsed = parseSession(json);
    if (!parsed.ok) return parsed;
    this.captureUndo();
    this.applyPersistedState(parsed.state);
    this.notify();
    this.emitNotice('Session imported.', 'success');
    return parsed;
  }

  setTrackVolume(trackIndex: number, volume: number): void {
    const track = this.tracks[trackIndex];
    track.volume = volume;
    this.trackGains[trackIndex].gain.rampTo(volume, 0.05);
    this.persistState();
    this.notify();
  }

  toggleTrackMute(trackIndex: number): void {
    const track = this.tracks[trackIndex];
    track.muted = !track.muted;
    this.trackGains[trackIndex].gain.rampTo(track.muted ? 0 : track.volume, 0.05);
    this.persistState();
    this.notify();
  }

  selectTrack(trackIndex: number): void {
    if (trackIndex < 0 || trackIndex >= MAX_TRACKS) return;
    this.currentTrackIndex = trackIndex;
    this.settings.instrumentId = this.tracks[trackIndex].instrumentId;
    this.replaceLiveSynth(this.settings.instrumentId);
    this.notify();
  }

  private initDegreeSynths(instrumentId: InstrumentId): void {
    for (const degree of ALL_DEGREES) {
      this.degreeSynths.get(degree)?.dispose();
      this.degreeSynths.set(
        degree,
        createInstrument(instrumentId, this.liveGain, 6, true),
      );
    }
  }

  private getDegreeSynth(degree: ChordDegree): ReturnType<typeof createInstrument> {
    const synth = this.degreeSynths.get(degree);
    if (!synth) throw new Error(`Missing synth for degree ${degree}`);
    return synth;
  }

  private replaceLiveSynth(instrumentId: InstrumentId): void {
    this.initDegreeSynths(instrumentId);
  }

  private replaceTrackSynth(trackIndex: number, instrumentId: InstrumentId): void {
    this.trackSynths[trackIndex].dispose();
    this.trackSynths[trackIndex] = createInstrument(
      instrumentId,
      this.trackGains[trackIndex],
    );
  }

  playChord(degree: ChordDegree, mod: LoopEvent['mod'], chordName: string): number {
    const notes = getChordNotes(degree, this.settings.key, this.settings.octave, mod);
    const synth = this.getDegreeSynth(degree);
    const now = Tone.now();
    const token = (this.pressToken.get(degree) ?? 0) + 1;
    this.pressToken.set(degree, token);

    const wasActive = this.activeDegrees.has(degree);
    if (wasActive && this.looperState === 'record') {
      this.recordEvent('off', degree, this.activeMods.get(degree) ?? 'base');
    }

    this.displayChord = chordName;
    this.stopArp(degree);
    synth.releaseAll(now);

    const attackTime = now + 0.01;
    const mode = this.settings.playMode;

    if (mode === 'drum') {
      triggerDrum(degree, this.liveGain, attackTime);
      this.displayChord = DRUM_LABELS[DRUM_PAD_MAP[degree]];
      this.activeDegrees.set(degree, []);
      this.activeMods.set(degree, mod);
      if (this.looperState === 'record') {
        this.recordEvent('on', degree, mod);
      }
      this.notify();
      return token;
    }

    if (mode === 'lead' || mode === 'drone') {
      this.releaseOtherDegrees(degree, now);
    }

    switch (mode) {
      case 'play':
        synth.triggerAttack(notes, attackTime);
        break;
      case 'strum':
        strumNotes(synth, notes, attackTime, this.settings.strumSpeed);
        break;
      case 'lead':
        synth.triggerAttack(notes[0], attackTime);
        break;
      case 'drone':
        synth.triggerAttack(notes, attackTime);
        break;
      case 'arp':
        this.startArp(degree, synth, notes, attackTime);
        break;
    }

    this.activeDegrees.set(degree, mode === 'lead' ? [notes[0]] : notes);
    this.activeMods.set(degree, mod);

    if (this.looperState === 'record') {
      this.recordEvent('on', degree, mod);
    }

    this.notify();
    return token;
  }

  releaseChord(degree: ChordDegree, token?: number): void {
    if (token !== undefined && this.pressToken.get(degree) !== token) {
      return;
    }

    if (this.settings.playMode === 'drum') {
      this.activeDegrees.delete(degree);
      this.activeMods.delete(degree);
      this.notify();
      return;
    }

    const notes = this.activeDegrees.get(degree);
    const storedMod = this.activeMods.get(degree) ?? 'base';
    if (!notes) return;

    if (this.settings.playMode === 'drone') {
      return;
    }

    this.stopArp(degree);
    this.getDegreeSynth(degree).triggerRelease(notes, Tone.now());
    this.activeDegrees.delete(degree);
    this.activeMods.delete(degree);

    if (this.looperState === 'record') {
      this.recordEvent('off', degree, storedMod);
    }

    if (this.activeDegrees.size === 0) {
      this.displayChord = null;
    }
    this.notify();
  }

  releaseAll(): void {
    const now = Tone.now();
    for (const degree of ALL_DEGREES) {
      this.stopArp(degree);
    }
    for (const synth of this.degreeSynths.values()) {
      synth.releaseAll(now);
    }
    this.activeDegrees.clear();
    this.activeMods.clear();
    this.pressToken.clear();
    this.displayChord = null;
    this.notify();
  }

  private releaseOtherDegrees(except: ChordDegree, time: number): void {
    for (const degree of [...this.activeDegrees.keys()]) {
      if (degree === except) continue;
      this.stopArp(degree);
      const n = this.activeDegrees.get(degree);
      if (n) this.getDegreeSynth(degree).triggerRelease(n, time);
      this.activeDegrees.delete(degree);
      this.activeMods.delete(degree);
    }
  }

  private startArp(
    degree: ChordDegree,
    synth: ReturnType<typeof createInstrument>,
    notes: string[],
    startTime: number,
  ): void {
    if (Tone.getTransport().state !== 'started') {
      Tone.getTransport().start();
    }

    const sequence = buildArpSequence(notes, this.settings.arpPattern);
    const subdivision = ARP_SUBDIVISION[this.settings.arpRate];

    const seq = new Tone.Sequence(
      (time, note) => {
        synth.triggerAttackRelease(note as string, '16n', time);
      },
      sequence,
      subdivision,
    );

    seq.start(startTime);
    this.arpSequences.set(degree, seq);
  }

  private stopArp(degree: ChordDegree): void {
    const seq = this.arpSequences.get(degree);
    if (seq) {
      seq.stop();
      seq.dispose();
      this.arpSequences.delete(degree);
    }
  }

  private recordEvent(
    type: 'on' | 'off',
    degree: ChordDegree,
    mod: LoopEvent['mod'],
  ): void {
    const transport = Tone.getTransport();
    const elapsed = transport.seconds - this.recordStartTransportTime;
    const time =
      this.loopLengthSeconds > 0
        ? elapsed % this.loopLengthSeconds
        : Math.max(0, elapsed);

    this.recordingEvents.push({
      kind: this.settings.playMode === 'drum' ? 'drum' : 'chord',
      time,
      degree,
      mod,
      type,
      playMode: this.settings.playMode,
      strumSpeed: this.settings.strumSpeed,
      arpPattern: this.settings.arpPattern,
      arpRate: this.settings.arpRate,
    });
  }

  advanceLooper(): void {
    const action = getLooperAdvanceAction(this.looperState, {
      syncScheduled: this.syncLoopStartHandler !== null,
    });
    switch (action) {
      case 'enter_waiting':
        this.enterWaiting();
        break;
      case 'arm_recording':
        this.armRecording();
        break;
      case 'stop_recording':
        this.stopRecording();
        break;
      case 'arm_next_layer':
        this.armNextLayer();
        break;
      case 'noop':
        break;
    }
  }

  clearCurrentTrack(): void {
    const track = this.tracks[this.currentTrackIndex];
    if (track.events.length === 0) return;

    this.captureUndo();
    this.disposeTrackPart(this.currentTrackIndex);
    track.events = [];
    track.state = 'empty';

    const anyContent = this.tracks.some((t) => t.events.length > 0);
    if (!anyContent) {
      this.clearAllTracksWithoutUndo();
      return;
    }

    if (this.looperState === 'loop') {
      this.rebuildAllParts();
    }
    this.persistState();
    this.notify();
  }

  clearAllTracks(): void {
    if (!this.tracks.some((t) => t.events.length > 0) && this.looperState === 'off') {
      return;
    }
    this.captureUndo();
    this.clearAllTracksWithoutUndo();
  }

  private clearAllTracksWithoutUndo(): void {
    this.stopTransport();
    for (let i = 0; i < MAX_TRACKS; i++) {
      this.disposeTrackPart(i);
      this.tracks[i] = createEmptyTrack(i);
    }
    this.currentTrackIndex = 0;
    this.loopLengthSeconds = 0;
    this.looperState = 'off';
    this.recordingEvents = [];
    this.persistState();
    this.notify();
  }

  private enterWaiting(): void {
    this.clearSyncCallback();
    this.currentTrackIndex = this.findNextEmptyTrack();
    this.looperState = 'waiting';
    this.resetTrackStates(this.currentTrackIndex, 'waiting');
    this.settings.instrumentId = this.tracks[this.currentTrackIndex].instrumentId;
    this.replaceLiveSynth(this.settings.instrumentId);
    this.notify();
  }

  private armNextLayer(): void {
    const next = this.findNextEmptyTrack();
    this.currentTrackIndex = next;
    this.settings.instrumentId = this.tracks[next].instrumentId;
    this.replaceLiveSynth(this.settings.instrumentId);
    this.resetTrackStates(next, 'waiting');
    this.armRecording();
  }

  private resetTrackStates(currentIndex: number, currentState: LoopTrack['state']): void {
    for (const track of this.tracks) {
      if (track.id === currentIndex) {
        track.state = currentState;
      } else if (track.events.length > 0) {
        track.state = 'playing';
      } else {
        track.state = 'empty';
      }
    }
  }

  private findNextEmptyTrack(): number {
    const empty = this.tracks.findIndex((t) => t.events.length === 0);
    return empty === -1 ? 0 : empty;
  }

  private armRecording(): void {
    const transport = Tone.getTransport();
    this.recordingEvents = [];
    this.tracks[this.currentTrackIndex].state = 'waiting';

    const needsSync =
      this.loopLengthSeconds > 0 &&
      this.tracks.some((track) => track.events.length > 0);

    if (needsSync) {
      this.scheduleSyncedRecord();
      this.notify();
      return;
    }

    if (this.barCount > 0) {
      this.looperState = 'countIn';
      if (transport.state !== 'started') {
        transport.start();
      }
      const startTime = transport.seconds + 0.1;
      this.metronome.scheduleCountIn(4, startTime, () => this.beginRecording());
      this.notify();
      return;
    }

    this.beginRecording();
  }

  private scheduleSyncedRecord(): void {
    const transport = Tone.getTransport();
    if (transport.state !== 'started') {
      transport.start();
    }

    this.clearSyncCallback();
    this.looperState = 'syncing';
    this.tracks[this.currentTrackIndex].state = 'waiting';

    const startRecording = (): void => {
      this.clearSyncCallback();
      this.beginRecording();
    };

    if (!transport.loop || this.loopLengthSeconds <= 0) {
      startRecording();
      return;
    }

    // Already at the loop downbeat — start immediately
    if (transport.progress < 0.05) {
      startRecording();
      return;
    }

    // Transport.loop resets ticks at loopEnd, so absolute scheduleOnce times
    // beyond the loop length never fire. Wait for the next loop wrap instead.
    this.syncLoopStartHandler = startRecording;
    transport.on('loopStart', this.syncLoopStartHandler);
  }

  private beginRecording(): void {
    const transport = Tone.getTransport();
    this.looperState = 'record';
    this.tracks[this.currentTrackIndex].state = 'recording';
    this.recordingEvents = [];

    if (this.loopLengthSeconds > 0 && this.tracks.some((t) => t.events.length > 0)) {
      const phase = transport.seconds % this.loopLengthSeconds;
      this.recordStartTransportTime = transport.seconds - phase;
    } else {
      this.recordStartTransportTime = transport.seconds;
    }

    if (transport.state !== 'started') {
      transport.start();
    }

    if (this.barCount > 0 && this.currentTrackIndex === 0 && this.loopLengthSeconds === 0) {
      const duration = this.getBarDuration() * this.barCount;
      this.loopLengthSeconds = Math.min(duration, MAX_LOOP_SECONDS);
    }

    if (this.loopLengthSeconds > 0) {
      this.clearFixedLengthCallback();

      if (transport.loop) {
        // Same tick-reset issue: stop on the next loop wrap, not via absolute time
        this.stopLoopStartHandler = () => {
          this.clearFixedLengthCallback();
          if (this.looperState === 'record') {
            this.stopRecording();
          }
        };
        transport.on('loopStart', this.stopLoopStartHandler);
      } else {
        this.fixedLengthCallbackId = transport.scheduleOnce(() => {
          if (this.looperState === 'record') {
            this.stopRecording();
          }
        }, `+${this.loopLengthSeconds}`);
      }
    }

    this.metronome.startRecordingClicks(
      transport.seconds,
      this.loopLengthSeconds > 0 ? this.loopLengthSeconds : MAX_LOOP_SECONDS,
    );

    this.notify();
  }

  private stopRecording(): void {
    const transport = Tone.getTransport();
    this.metronome.stop();
    this.clearFixedLengthCallback();
    this.clearSyncCallback();

    this.captureUndo();

    const track = this.tracks[this.currentTrackIndex];
    track.events = [...this.recordingEvents];
    track.instrumentId = this.settings.instrumentId;
    track.state = 'playing';

    if (this.currentTrackIndex === 0 && this.barCount === 0) {
      const duration = transport.seconds - this.recordStartTransportTime;
      this.loopLengthSeconds = Math.min(Math.max(duration, 0.5), MAX_LOOP_SECONDS);
      track.events = this.normalizeEvents(track.events, this.loopLengthSeconds);
    } else if (this.loopLengthSeconds > 0) {
      track.events = this.normalizeEvents(track.events, this.loopLengthSeconds);
    }

    if (this.quantizeGrid !== 'off' && this.loopLengthSeconds > 0) {
      track.events = quantizeLoopEvents(
        track.events,
        this.settings.bpm,
        this.quantizeGrid,
        this.loopLengthSeconds,
      );
    }

    this.replaceTrackSynth(this.currentTrackIndex, track.instrumentId);
    this.recordingEvents = [];
    this.looperState = 'loop';

    for (const t of this.tracks) {
      t.state = t.events.length > 0 ? 'playing' : 'empty';
    }

    const nextEmpty = this.findNextEmptyTrack();
    if (nextEmpty !== -1) {
      this.currentTrackIndex = nextEmpty;
    }

    this.setupTransportLoop();
    this.rebuildAllParts();

    if (transport.state !== 'started') {
      transport.start();
    }

    this.persistState();
    this.notify();
  }

  private normalizeEvents(events: LoopEvent[], length: number): LoopEvent[] {
    return events
      .filter((e) => e.time < length)
      .map((e) => migrateLoopEvent({ ...e, time: Math.max(0, e.time) }));
  }

  private setupTransportLoop(): void {
    const transport = Tone.getTransport();
    transport.loop = true;
    transport.loopStart = 0;
    transport.loopEnd = this.loopLengthSeconds;
    transport.bpm.value = this.settings.bpm;
  }

  private rebuildAllParts(): void {
    const transport = Tone.getTransport();
    const loopLen = this.loopLengthSeconds;
    const partStart =
      loopLen > 0 ? transport.seconds - (transport.seconds % loopLen) : 0;
    const bpm = this.settings.bpm;

    for (let i = 0; i < MAX_TRACKS; i++) {
      this.disposeTrackPart(i);
      const track = this.tracks[i];
      if (track.events.length === 0) continue;

      track.state = 'playing';
      this.replaceTrackSynth(i, track.instrumentId);
      this.trackGains[i].gain.value = track.muted ? 0 : track.volume;

      const playbackEvents = expandLoopEvents(
        track.events,
        this.settings.key,
        this.settings.octave,
        loopLen,
        bpm,
      );

      const partEvents: Array<[number, (typeof playbackEvents)[0]]> =
        playbackEvents.map((event) => [event.time, event]);

      const part = new Tone.Part((time, event) => {
        if (event.type === 'drum' && event.degree !== undefined) {
          triggerDrum(event.degree, this.trackGains[i], time);
          return;
        }
        applyPlaybackEvent(this.trackSynths[i], event, time);
      }, partEvents);

      part.loop = true;
      part.loopEnd = loopLen;
      part.start(partStart);
      this.trackParts[i] = part;
    }
    this.notify();
  }

  private disposeTrackPart(index: number): void {
    const part = this.trackParts[index];
    if (part) {
      part.stop();
      part.dispose();
      this.trackParts[index] = null;
    }
  }

  private stopTransport(): void {
    const transport = Tone.getTransport();
    transport.stop();
    transport.cancel();
    transport.loop = false;
    this.metronome.stop();
    this.clearFixedLengthCallback();
    this.clearSyncCallback();
  }

  private getBarDuration(): number {
    return (4 * 60) / Tone.getTransport().bpm.value;
  }

  private clearFixedLengthCallback(): void {
    const transport = Tone.getTransport();
    if (this.fixedLengthCallbackId !== null) {
      transport.clear(this.fixedLengthCallbackId);
      this.fixedLengthCallbackId = null;
    }
    if (this.stopLoopStartHandler) {
      transport.off('loopStart', this.stopLoopStartHandler);
      this.stopLoopStartHandler = null;
    }
  }

  private clearSyncCallback(): void {
    const transport = Tone.getTransport();
    if (this.syncLoopStartHandler) {
      transport.off('loopStart', this.syncLoopStartHandler);
      this.syncLoopStartHandler = null;
    }
  }

  dispose(): void {
    this.stopTransport();
    for (const degree of ALL_DEGREES) this.stopArp(degree);
    for (const synth of this.degreeSynths.values()) synth.dispose();
    this.liveGain.dispose();
    this.masterGain.dispose();
    this.effects.dispose();
    this.metronome.dispose();
    for (const synth of this.trackSynths) synth.dispose();
    for (const gain of this.trackGains) gain.dispose();
    for (let i = 0; i < MAX_TRACKS; i++) this.disposeTrackPart(i);
  }
}

let engineInstance: AudioEngine | null = null;

export function getEngine(): AudioEngine {
  if (!engineInstance) {
    engineInstance = new AudioEngine();
  }
  return engineInstance;
}

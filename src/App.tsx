import { useCallback, useEffect, useRef, useState } from 'react';
import { checkBrowserSupport, resumeAudioContext } from './audio/browserSupport';
import { getChordName, modFromDirection, resolveJoystickDirection } from './audio/chords';
import { DRUM_LABELS, DRUM_PAD_MAP } from './audio/drums';
import { getInstrumentLabel } from './audio/instruments';
import { decodeShareUrl } from './audio/midiExport';
import { sessionParseErrorMessage } from './audio/storage';
import { trackEvent } from './analytics';
import { ChordPad } from './components/ChordPad';
import { ChordVisualizer } from './components/ChordVisualizer';
import { HelpPanel } from './components/HelpPanel';
import { Joystick } from './components/Joystick';
import { LooperPanel } from './components/LooperPanel';
import { MenuBar, type MenuId } from './components/MenuBar';
import { NoticeBar } from './components/NoticeBar';
import { OnboardingOverlay } from './components/OnboardingOverlay';
import { ProgressionPanel } from './components/ProgressionPanel';
import { ProjectPanel } from './components/ProjectPanel';
import { useAudioEngine } from './hooks/useAudioEngine';
import { useChordHistory } from './hooks/useChordHistory';
import {
  isOnboardingComplete,
  markOnboardingComplete,
  type OnboardingStep,
} from './hooks/useOnboarding';
import { useNotice } from './hooks/useNotice';
import type { ChordDegree, InstrumentId, JoystickDirection, LooperState, PlayMode } from './types';
import { DIGIT_TO_TRACK, KEY_TO_DEGREE, MOD_KEY_CODES, MOD_KEY_TO_DIRECTION, PLAY_MODES } from './types';
import styles from './App.module.css';

const LOOPER_LABELS: Record<LooperState, string> = {
  off: 'Looper OFF',
  waiting: 'WAITING — set bars, press ●',
  syncing: 'SYNC — recording at next loop',
  countIn: 'COUNT IN...',
  record: 'RECORDING',
  loop: 'LOOPING — press ● to add layer',
};

function App() {
  const { snapshot, engine } = useAudioEngine();
  const { notice, showNotice, clearNotice } = useNotice();
  const [activeMenu, setActiveMenu] = useState<MenuId>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [joystickDir, setJoystickDir] = useState<JoystickDirection>('base');
  const [activeDegrees, setActiveDegrees] = useState<Set<ChordDegree>>(new Set());
  const [started, setStarted] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>(() =>
    isOnboardingComplete() ? 'done' : 'play',
  );
  const prevLooperState = useRef<LooperState>('off');
  const looperSectionRef = useRef<HTMLDivElement>(null);
  const activeDegreesRef = useRef(activeDegrees);
  const joystickDirRef = useRef(joystickDir);
  const pressTokensRef = useRef(new Map<ChordDegree, number>());
  const { blocks, startBlock, endBlock, updateBlockName } = useChordHistory();

  activeDegreesRef.current = activeDegrees;
  joystickDirRef.current = joystickDir;

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.startsWith('#s=')) return;

    const shared = decodeShareUrl(hash);
    window.history.replaceState(null, '', window.location.pathname);

    if (shared) {
      const result = engine.importSession(JSON.stringify(shared));
      if (result.ok) {
        showNotice('Shared session loaded.', 'success');
      }
    } else {
      showNotice('Could not load share link.', 'error');
    }
  }, [engine, showNotice]);

  useEffect(() => {
    engine.setNoticeListener((message, variant) => showNotice(message, variant));
    return () => engine.setNoticeListener(null);
  }, [engine, showNotice]);

  useEffect(() => {
    const support = checkBrowserSupport();
    if (!support.supported && support.message) {
      showNotice(support.message, 'error', 0);
    }
  }, [showNotice]);

  useEffect(() => {
    const onVisible = async () => {
      if (document.hidden || !started) return;
      const resumed = await resumeAudioContext();
      if (!resumed) {
        showNotice('Tap anywhere to resume audio.', 'info');
      }
    };

    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [showNotice, started]);

  useEffect(() => {
    if (onboardingStep !== 'loop') return;
    looperSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [onboardingStep]);

  useEffect(() => {
    if (snapshot.looperState === 'loop' && prevLooperState.current === 'record') {
      trackEvent('first_loop');
      if (onboardingStep === 'loop') {
        setOnboardingStep('done');
        markOnboardingComplete();
      }
    }
    prevLooperState.current = snapshot.looperState;
  }, [snapshot.looperState, onboardingStep]);

  const skipOnboarding = () => {
    setOnboardingStep('done');
    markOnboardingComplete();
  };

  const handleStart = async () => {
    setStartError(null);
    const result = await engine.start();
    if (!result.ok) {
      setStartError(result.error);
      showNotice(result.error, 'error', 0);
      return;
    }
    trackEvent('start_completed');
    setStarted(true);
  };

  const handlePress = useCallback(
    (degree: ChordDegree) => {
      if (!started) return;
      trackEvent('first_chord');
      if (onboardingStep === 'play') {
        setOnboardingStep('mod');
      }
      const mod = modFromDirection(joystickDirRef.current);
      const name =
        snapshot.settings.playMode === 'drum'
          ? DRUM_LABELS[DRUM_PAD_MAP[degree]]
          : getChordName(degree, snapshot.settings.key, mod);
      const token = engine.playChord(degree, mod, name);
      pressTokensRef.current.set(degree, token);
      startBlock(degree, name);
      setActiveDegrees((prev) => {
        const next = new Set(prev).add(degree);
        activeDegreesRef.current = next;
        return next;
      });
    },
    [engine, onboardingStep, snapshot.settings.key, snapshot.settings.playMode, started, startBlock],
  );

  const handleRelease = useCallback(
    (degree: ChordDegree, _pointerId?: number) => {
      if (!started) return;
      const token = pressTokensRef.current.get(degree);
      engine.releaseChord(degree, token);
      endBlock(degree);
      setActiveDegrees((prev) => {
        const next = new Set(prev);
        next.delete(degree);
        activeDegreesRef.current = next;
        return next;
      });
    },
    [engine, started, endBlock],
  );

  const handleJoystickChange = useCallback(
    (dir: JoystickDirection) => {
      setJoystickDir(dir);
      if (
        onboardingStep === 'mod' &&
        dir !== 'base' &&
        activeDegreesRef.current.size > 0
      ) {
        setOnboardingStep('loop');
      }
    },
    [onboardingStep],
  );

  useEffect(() => {
    if (!started || activeDegreesRef.current.size === 0) return;
    if (joystickDir === 'base') return;

    for (const degree of activeDegreesRef.current) {
      const mod = modFromDirection(joystickDir);
      const name = getChordName(degree, snapshot.settings.key, mod);
      const token = engine.playChord(degree, mod, name);
      pressTokensRef.current.set(degree, token);
      updateBlockName(degree, name);
    }
  }, [engine, joystickDir, snapshot.settings.key, started, updateBlockName]);

  useEffect(() => {
    if (!started) return;

    const keysDown = new Set<string>();
    const arrowKeysDown = new Set<string>();
    const modKeyStack: string[] = [];
    const ARROW_CODES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    const syncJoystick = () => {
      for (let i = modKeyStack.length - 1; i >= 0; i--) {
        const code = modKeyStack[i];
        if (code === 'KeyS') {
          handleJoystickChange('base');
          return;
        }
        const dir = MOD_KEY_TO_DIRECTION[code];
        if (dir) {
          handleJoystickChange(dir);
          return;
        }
      }

      if (arrowKeysDown.size > 0) {
        handleJoystickChange(
          resolveJoystickDirection(
            arrowKeysDown.has('ArrowUp'),
            arrowKeysDown.has('ArrowDown'),
            arrowKeysDown.has('ArrowLeft'),
            arrowKeysDown.has('ArrowRight'),
          ),
        );
        return;
      }

      handleJoystickChange('base');
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (e.code === 'Space') {
        e.preventDefault();
        engine.advanceLooper();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ') {
        e.preventDefault();
        engine.undoLastChange();
        return;
      }

      const trackIndex = DIGIT_TO_TRACK[e.code];
      if (trackIndex !== undefined) {
        engine.selectTrack(trackIndex);
        return;
      }

      const inputKey =
        e.key.length === 1 && /[a-z]/i.test(e.key) ? e.key.toLowerCase() : e.key;
      const degree = KEY_TO_DEGREE[inputKey];
      if (degree && !keysDown.has(inputKey)) {
        keysDown.add(inputKey);
        handlePress(degree);
        return;
      }

      if (MOD_KEY_CODES.has(e.code)) {
        e.preventDefault();
        if (!modKeyStack.includes(e.code)) {
          modKeyStack.push(e.code);
          syncJoystick();
        }
        return;
      }

      if (ARROW_CODES.has(e.code)) {
        e.preventDefault();
        if (!arrowKeysDown.has(e.code)) {
          arrowKeysDown.add(e.code);
          syncJoystick();
        }
        return;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const inputKey =
        e.key.length === 1 && /[a-z]/i.test(e.key) ? e.key.toLowerCase() : e.key;
      const degree = KEY_TO_DEGREE[inputKey];
      if (degree && keysDown.has(inputKey)) {
        keysDown.delete(inputKey);
        handleRelease(degree);
      }

      if (MOD_KEY_CODES.has(e.code)) {
        const idx = modKeyStack.indexOf(e.code);
        if (idx !== -1) modKeyStack.splice(idx, 1);
        syncJoystick();
        return;
      }

      if (ARROW_CODES.has(e.code)) {
        arrowKeysDown.delete(e.code);
        syncJoystick();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [engine, handleJoystickChange, handlePress, handleRelease, started]);

  const handleImportSession = (json: string) => {
    const result = engine.importSession(json);
    if (!result.ok) {
      showNotice(sessionParseErrorMessage(result.error), 'error');
    }
  };

  const handleAdvanceLooper = () => {
    const wasLoop = snapshot.looperState === 'loop';
    engine.advanceLooper();
    if (wasLoop) {
      trackEvent('second_layer');
    }
  };

  const instrumentLabel = getInstrumentLabel(snapshot.settings.instrumentId);
  const playModeLabel =
    PLAY_MODES.find((m) => m.id === snapshot.settings.playMode)?.label ?? 'Play';

  return (
    <div className={styles.app}>
      <NoticeBar notice={notice} onDismiss={clearNotice} />

      {!started && (
        <div className={styles.overlay}>
          <div className={styles.overlayCard}>
            <h1>Loop Loom</h1>
            <p className={styles.overlayIntro}>
              Play diatonic chords, shape them with the joystick, and layer loops — no music theory
              required.
            </p>
            {startError && <p className={styles.startError}>{startError}</p>}
            <button type="button" className={styles.startBtn} onClick={handleStart}>
              Tap to Start
            </button>
          </div>
        </div>
      )}

      {started && onboardingStep !== 'done' && (
        <OnboardingOverlay step={onboardingStep} onSkip={skipOnboarding} />
      )}

      <HelpPanel open={helpOpen} onClose={() => setHelpOpen(false)} />

      <header className={styles.header}>
        <h1>Loop Loom</h1>
        <p>U I O / J K L ; · QWEASDZXC mod · 1–6 tracks · Space = looper</p>
      </header>

      <MenuBar
        activeMenu={activeMenu}
        onMenuToggle={setActiveMenu}
        keyName={snapshot.settings.key}
        octave={snapshot.settings.octave}
        instrumentId={snapshot.settings.instrumentId}
        instrumentLabel={instrumentLabel}
        bpm={snapshot.settings.bpm}
        playMode={snapshot.settings.playMode}
        playModeLabel={playModeLabel}
        strumSpeed={snapshot.settings.strumSpeed}
        arpPattern={snapshot.settings.arpPattern}
        arpRate={snapshot.settings.arpRate}
        reverbOn={snapshot.settings.reverbOn}
        delaySetting={snapshot.settings.delaySetting}
        onKeyChange={(key) => engine.setKey(key)}
        onOctaveChange={(delta) => engine.setOctave(snapshot.settings.octave + delta)}
        onSetInstrument={(id: InstrumentId) => engine.setInstrument(id)}
        onBpmChange={(bpm) => engine.setBpm(bpm)}
        onSetPlayMode={(mode: PlayMode) => engine.setPlayMode(mode)}
        onCycleStrumSpeed={() => engine.cycleStrumSpeed()}
        onCycleArpPattern={() => engine.cycleArpPattern()}
        onCycleArpRate={() => engine.cycleArpRate()}
        onToggleReverb={() => engine.toggleReverb()}
        onCycleDelay={() => engine.cycleDelay()}
        onOpenHelp={() => setHelpOpen(true)}
      />

      <ChordVisualizer
        blocks={blocks}
        looperLabel={LOOPER_LABELS[snapshot.looperState]}
        looperState={snapshot.looperState}
        keyLabel={`Key ${snapshot.settings.key}${snapshot.settings.octave !== 0 ? ` (${snapshot.settings.octave >= 0 ? '+' : ''}${snapshot.settings.octave})` : ''}`}
        instrumentLabel={instrumentLabel}
        playModeLabel={playModeLabel}
        chordName={snapshot.displayChord}
      />

      <div className={styles.playAreaSticky}>
        <div className={styles.playArea}>
          <Joystick
            direction={joystickDir}
            onDirectionChange={handleJoystickChange}
            onPress={() => started && handleAdvanceLooper()}
          />

          <ChordPad
            activeDegrees={activeDegrees}
            keyName={snapshot.settings.key}
            playMode={snapshot.settings.playMode}
            onPress={handlePress}
            onRelease={handleRelease}
            disabled={!started}
          />
        </div>
      </div>

      <div className={styles.looperSection} ref={looperSectionRef}>
        <LooperPanel
          tracks={snapshot.tracks}
          currentTrackIndex={snapshot.currentTrackIndex}
          looperState={snapshot.looperState}
          barCount={snapshot.barCount}
          loopLengthSeconds={snapshot.loopLengthSeconds}
          quantizeGrid={snapshot.quantizeGrid}
          canUndo={snapshot.canUndo}
          onSelectTrack={(i) => engine.selectTrack(i)}
          onCycleTrackInstrument={(i) => engine.cycleTrackInstrument(i)}
          onSetTrackInstrument={(i, id) => engine.setTrackInstrument(i, id)}
          onToggleMute={(i) => engine.toggleTrackMute(i)}
          onVolumeChange={(i, v) => engine.setTrackVolume(i, v)}
          onClearTrack={() => engine.clearCurrentTrack()}
          onClearAll={() => engine.clearAllTracks()}
          onReplaceTrack={() => engine.replaceCurrentTrack()}
          onUndo={() => engine.undoLastChange()}
          onCycleQuantize={() => engine.cycleQuantizeGrid()}
          onExportSession={() => {
            trackEvent('export');
            engine.downloadSessionFile();
          }}
          onImportSession={handleImportSession}
          onImportError={(message) => showNotice(message, 'error')}
          onAdjustBars={(d) => engine.adjustBarCount(d)}
          onAdvanceLooper={handleAdvanceLooper}
        />

        <ProjectPanel
          activeProject={snapshot.activeProject}
          lastSavedAt={snapshot.lastSavedAt}
          onCreateProject={(name) => engine.createNamedProject(name)}
          onLoadProject={(id) => {
            const ok = engine.loadNamedProject(id);
            if (ok) trackEvent('project_reopened');
            return ok;
          }}
          onRenameProject={(name) => engine.renameActiveProject(name)}
          onGetState={() => engine.getPersistedStatePublic()}
          onShare={(message) => showNotice(message, 'success')}
          onShareError={(message) => showNotice(message, 'error')}
        />

        <ProgressionPanel
          tracks={snapshot.tracks}
          keyName={snapshot.settings.key}
          onApplyStarter={(degrees) => engine.applyStarterProgression(degrees)}
          onAddBass={() => engine.applyAutoBassLayer()}
        />
      </div>
    </div>
  );
}

export default App;

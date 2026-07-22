import { useCallback, useEffect, useRef, useState } from 'react';
import { getChordName, modFromDirection, resolveJoystickDirection } from './audio/chords';
import { getInstrumentLabel } from './audio/instruments';
import { ChordPad } from './components/ChordPad';
import { ChordVisualizer } from './components/ChordVisualizer';
import { Joystick } from './components/Joystick';
import { LooperPanel } from './components/LooperPanel';
import { MenuBar, type MenuId } from './components/MenuBar';
import { useAudioEngine } from './hooks/useAudioEngine';
import { useChordHistory } from './hooks/useChordHistory';
import type { ChordDegree, JoystickDirection, LooperState } from './types';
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
  const [activeMenu, setActiveMenu] = useState<MenuId>(null);
  const [joystickDir, setJoystickDir] = useState<JoystickDirection>('base');
  const [activeDegrees, setActiveDegrees] = useState<Set<ChordDegree>>(new Set());
  const [started, setStarted] = useState(false);
  const activeDegreesRef = useRef(activeDegrees);
  const joystickDirRef = useRef(joystickDir);
  const pressTokensRef = useRef(new Map<ChordDegree, number>());
  const { blocks, startBlock, endBlock, updateBlockName } = useChordHistory();

  activeDegreesRef.current = activeDegrees;
  joystickDirRef.current = joystickDir;

  const handleStart = async () => {
    await engine.start();
    setStarted(true);
  };

  const handlePress = useCallback(
    (degree: ChordDegree) => {
      if (!started) return;
      const mod = modFromDirection(joystickDirRef.current);
      const name = getChordName(degree, snapshot.settings.key, mod);
      const token = engine.playChord(degree, mod, name);
      pressTokensRef.current.set(degree, token);
      startBlock(degree, name);
      setActiveDegrees((prev) => {
        const next = new Set(prev).add(degree);
        activeDegreesRef.current = next;
        return next;
      });
    },
    [engine, snapshot.settings.key, started, startBlock],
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
          setJoystickDir('base');
          return;
        }
        const dir = MOD_KEY_TO_DIRECTION[code];
        if (dir) {
          setJoystickDir(dir);
          return;
        }
      }

      if (arrowKeysDown.size > 0) {
        setJoystickDir(
          resolveJoystickDirection(
            arrowKeysDown.has('ArrowUp'),
            arrowKeysDown.has('ArrowDown'),
            arrowKeysDown.has('ArrowLeft'),
            arrowKeysDown.has('ArrowRight'),
          ),
        );
        return;
      }

      setJoystickDir('base');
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
  }, [engine, handlePress, handleRelease, started]);

  const instrumentLabel = getInstrumentLabel(snapshot.settings.instrumentId);
  const playModeLabel =
    PLAY_MODES.find((m) => m.id === snapshot.settings.playMode)?.label ?? 'Play';

  return (
    <div className={styles.app}>
      {!started && (
        <div className={styles.overlay}>
          <div className={styles.overlayCard}>
            <h1>Loop Loom</h1>
            <button type="button" className={styles.startBtn} onClick={handleStart}>
              Tap to Start
            </button>
          </div>
        </div>
      )}

      <header className={styles.header}>
        <h1>Loop Loom</h1>
        <p>U I O / J K L ; · QWEASDZXC mod · 1–6 tracks · Space = looper</p>
      </header>

      <MenuBar
        activeMenu={activeMenu}
        onMenuToggle={setActiveMenu}
        keyName={snapshot.settings.key}
        octave={snapshot.settings.octave}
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
        onCycleInstrument={() => engine.cycleInstrument()}
        onBpmChange={(bpm) => engine.setBpm(bpm)}
        onCyclePlayMode={() => engine.cyclePlayMode()}
        onCycleStrumSpeed={() => engine.cycleStrumSpeed()}
        onCycleArpPattern={() => engine.cycleArpPattern()}
        onCycleArpRate={() => engine.cycleArpRate()}
        onToggleReverb={() => engine.toggleReverb()}
        onCycleDelay={() => engine.cycleDelay()}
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
            onDirectionChange={setJoystickDir}
            onPress={() => started && engine.advanceLooper()}
          />

          <ChordPad
            activeDegrees={activeDegrees}
            onPress={handlePress}
            onRelease={handleRelease}
            disabled={!started}
          />
        </div>
      </div>

      <div className={styles.looperSection}>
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
          onExportSession={() => engine.downloadSessionFile()}
          onImportSession={(json) => engine.importSession(json)}
          onAdjustBars={(d) => engine.adjustBarCount(d)}
        />
      </div>
    </div>
  );
}

export default App;

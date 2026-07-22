import type { ArpPattern, ArpRate, DelaySetting, InstrumentId, Key, PlayMode, StrumSpeed } from '../types';
import { ARP_PATTERNS, INSTRUMENTS, KEYS, PLAY_MODES } from '../types';
import styles from './MenuBar.module.css';

type MenuId = 'key' | 'sound' | 'bpm' | 'mode' | null;

interface MenuBarProps {
  activeMenu: MenuId;
  onMenuToggle: (menu: MenuId) => void;
  keyName: Key;
  octave: number;
  instrumentId: InstrumentId;
  instrumentLabel: string;
  bpm: number;
  playMode: PlayMode;
  playModeLabel: string;
  strumSpeed: StrumSpeed;
  arpPattern: ArpPattern;
  arpRate: ArpRate;
  reverbOn: boolean;
  delaySetting: DelaySetting;
  onKeyChange: (key: Key) => void;
  onOctaveChange: (delta: number) => void;
  onSetInstrument: (id: InstrumentId) => void;
  onBpmChange: (bpm: number) => void;
  onSetPlayMode: (mode: PlayMode) => void;
  onCycleStrumSpeed: () => void;
  onCycleArpPattern: () => void;
  onCycleArpRate: () => void;
  onToggleReverb: () => void;
  onCycleDelay: () => void;
  onOpenHelp: () => void;
}

export function MenuBar({
  activeMenu,
  onMenuToggle,
  keyName,
  octave,
  instrumentId,
  instrumentLabel,
  bpm,
  playMode,
  playModeLabel,
  strumSpeed,
  arpPattern,
  arpRate,
  reverbOn,
  delaySetting,
  onKeyChange,
  onOctaveChange,
  onSetInstrument,
  onBpmChange,
  onSetPlayMode,
  onCycleStrumSpeed,
  onCycleArpPattern,
  onCycleArpRate,
  onToggleReverb,
  onCycleDelay,
  onOpenHelp,
}: MenuBarProps) {
  const currentMode = PLAY_MODES.find((m) => m.id === playMode);
  const currentArpPattern = ARP_PATTERNS.find((p) => p.id === arpPattern);

  const toggle = (menu: MenuId) => onMenuToggle(activeMenu === menu ? null : menu);

  return (
    <div className={styles.bar}>
      <div className={styles.buttons}>
        <button
          type="button"
          className={`${styles.menuBtn} ${styles.keyBtn} ${activeMenu === 'key' ? styles.open : ''}`}
          onClick={() => toggle('key')}
          aria-expanded={activeMenu === 'key'}
          aria-controls="menu-key"
        >
          Key
        </button>
        <button
          type="button"
          className={`${styles.menuBtn} ${styles.soundBtn} ${activeMenu === 'sound' ? styles.open : ''}`}
          onClick={() => toggle('sound')}
          aria-expanded={activeMenu === 'sound'}
          aria-controls="menu-sound"
        >
          Sound
        </button>
        <button
          type="button"
          className={`${styles.menuBtn} ${styles.modeBtn} ${activeMenu === 'mode' ? styles.open : ''}`}
          onClick={() => toggle('mode')}
          aria-expanded={activeMenu === 'mode'}
          aria-controls="menu-mode"
        >
          {playModeLabel}
        </button>
        <button
          type="button"
          className={`${styles.menuBtn} ${styles.bpmBtn} ${activeMenu === 'bpm' ? styles.open : ''}`}
          onClick={() => toggle('bpm')}
          aria-expanded={activeMenu === 'bpm'}
          aria-controls="menu-bpm"
        >
          BPM {bpm}
        </button>
        <button type="button" className={styles.helpBtn} onClick={onOpenHelp} aria-label="Open help">
          ?
        </button>
      </div>

      {activeMenu === 'key' && (
        <div className={styles.panel} id="menu-key">
          <div className={styles.keyGrid}>
            {KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className={`${styles.keyOption} ${k === keyName ? styles.selected : ''}`}
                onClick={() => onKeyChange(k)}
                aria-pressed={k === keyName}
              >
                {k}
              </button>
            ))}
          </div>
          <div className={styles.octaveRow}>
            <button type="button" onClick={() => onOctaveChange(-1)}>
              Oct −
            </button>
            <span>Octave {octave >= 0 ? `+${octave}` : octave}</span>
            <button type="button" onClick={() => onOctaveChange(1)}>
              Oct +
            </button>
          </div>
        </div>
      )}

      {activeMenu === 'sound' && (
        <div className={styles.panel} id="menu-sound">
          <p className={styles.currentSound}>{instrumentLabel}</p>
          <div className={styles.optionGrid}>
            {INSTRUMENTS.map((inst) => (
              <button
                key={inst.id}
                type="button"
                className={`${styles.optionBtn} ${inst.id === instrumentId ? styles.selectedOption : ''}`}
                onClick={() => onSetInstrument(inst.id)}
                aria-pressed={inst.id === instrumentId}
              >
                {inst.label}
              </button>
            ))}
          </div>
          <div className={styles.fxRow}>
            <button
              type="button"
              className={`${styles.fxBtn} ${reverbOn ? styles.fxOn : ''}`}
              onClick={onToggleReverb}
              aria-pressed={reverbOn}
            >
              Reverb {reverbOn ? 'ON' : 'OFF'}
            </button>
            <button type="button" className={styles.fxBtn} onClick={onCycleDelay}>
              Delay {delaySetting === 'off' ? 'OFF' : delaySetting}
            </button>
          </div>
        </div>
      )}

      {activeMenu === 'mode' && (
        <div className={styles.panel} id="menu-mode">
          <p className={styles.modeTitle}>{currentMode?.label ?? playModeLabel}</p>
          <p className={styles.modeDesc}>{currentMode?.description}</p>
          <div className={styles.optionGrid}>
            {PLAY_MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={`${styles.optionBtn} ${mode.id === playMode ? styles.selectedOption : ''}`}
                onClick={() => onSetPlayMode(mode.id)}
                aria-pressed={mode.id === playMode}
              >
                {mode.label}
              </button>
            ))}
          </div>
          {playMode === 'strum' && (
            <button type="button" className={styles.subBtn} onClick={onCycleStrumSpeed}>
              Strum speed: {strumSpeed}
            </button>
          )}
          {playMode === 'arp' && (
            <>
              <button type="button" className={styles.subBtn} onClick={onCycleArpPattern}>
                Pattern: {currentArpPattern?.label ?? arpPattern}
              </button>
              <button type="button" className={styles.subBtn} onClick={onCycleArpRate}>
                Rate: {arpRate}
              </button>
            </>
          )}
        </div>
      )}

      {activeMenu === 'bpm' && (
        <div className={styles.panel} id="menu-bpm">
          <label className={styles.bpmSlider}>
            Tempo: {bpm} BPM
            <input
              type="range"
              min={40}
              max={300}
              value={bpm}
              onChange={(e) => onBpmChange(Number(e.target.value))}
            />
          </label>
        </div>
      )}
    </div>
  );
}

export type { MenuId };

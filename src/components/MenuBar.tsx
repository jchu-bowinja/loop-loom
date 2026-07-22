import type { ArpPattern, ArpRate, DelaySetting, Key, PlayMode, StrumSpeed } from '../types';
import { ARP_PATTERNS, KEYS, PLAY_MODES } from '../types';
import styles from './MenuBar.module.css';

type MenuId = 'key' | 'sound' | 'bpm' | 'mode' | null;

interface MenuBarProps {
  activeMenu: MenuId;
  onMenuToggle: (menu: MenuId) => void;
  keyName: Key;
  octave: number;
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
  onCycleInstrument: () => void;
  onBpmChange: (bpm: number) => void;
  onCyclePlayMode: () => void;
  onCycleStrumSpeed: () => void;
  onCycleArpPattern: () => void;
  onCycleArpRate: () => void;
  onToggleReverb: () => void;
  onCycleDelay: () => void;
}

export function MenuBar({
  activeMenu,
  onMenuToggle,
  keyName,
  octave,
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
  onCycleInstrument,
  onBpmChange,
  onCyclePlayMode,
  onCycleStrumSpeed,
  onCycleArpPattern,
  onCycleArpRate,
  onToggleReverb,
  onCycleDelay,
}: MenuBarProps) {
  const currentMode = PLAY_MODES.find((m) => m.id === playMode);
  const currentArpPattern = ARP_PATTERNS.find((p) => p.id === arpPattern);

  return (
    <div className={styles.bar}>
      <div className={styles.buttons}>
        <button
          type="button"
          className={`${styles.menuBtn} ${styles.keyBtn} ${activeMenu === 'key' ? styles.open : ''}`}
          onClick={() => onMenuToggle(activeMenu === 'key' ? null : 'key')}
        >
          Key
        </button>
        <button
          type="button"
          className={`${styles.menuBtn} ${styles.soundBtn} ${activeMenu === 'sound' ? styles.open : ''}`}
          onClick={() => onMenuToggle(activeMenu === 'sound' ? null : 'sound')}
        >
          Sound
        </button>
        <button
          type="button"
          className={`${styles.menuBtn} ${styles.modeBtn} ${activeMenu === 'mode' ? styles.open : ''}`}
          onClick={() => onMenuToggle(activeMenu === 'mode' ? null : 'mode')}
        >
          {playModeLabel}
        </button>
        <button
          type="button"
          className={`${styles.menuBtn} ${styles.bpmBtn} ${activeMenu === 'bpm' ? styles.open : ''}`}
          onClick={() => onMenuToggle(activeMenu === 'bpm' ? null : 'bpm')}
        >
          BPM {bpm}
        </button>
      </div>

      {activeMenu === 'key' && (
        <div className={styles.panel}>
          <div className={styles.keyGrid}>
            {KEYS.map((k) => (
              <button
                key={k}
                type="button"
                className={`${styles.keyOption} ${k === keyName ? styles.selected : ''}`}
                onClick={() => onKeyChange(k)}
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
        <div className={styles.panel}>
          <p className={styles.currentSound}>{instrumentLabel}</p>
          <button type="button" className={styles.cycleBtn} onClick={onCycleInstrument}>
            Next sound →
          </button>
          <div className={styles.fxRow}>
            <button
              type="button"
              className={`${styles.fxBtn} ${reverbOn ? styles.fxOn : ''}`}
              onClick={onToggleReverb}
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
        <div className={styles.panel}>
          <p className={styles.modeTitle}>{currentMode?.label ?? playModeLabel}</p>
          <p className={styles.modeDesc}>{currentMode?.description}</p>
          <button type="button" className={styles.cycleBtn} onClick={onCyclePlayMode}>
            Next mode →
          </button>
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
        <div className={styles.panel}>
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

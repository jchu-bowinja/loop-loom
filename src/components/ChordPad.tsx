import { useRef } from 'react';
import { getChordName } from '../audio/chords';
import { DRUM_LABELS, DRUM_PAD_MAP } from '../audio/drums';
import { DEGREE_ROLE_LABELS } from '../constants/labels';
import type { ChordDegree, Key, PlayMode } from '../types';
import { CHORD_LAYOUT, DEGREE_TO_KEY } from '../types';
import styles from './ChordPad.module.css';

interface ChordPadProps {
  activeDegrees: Set<ChordDegree>;
  keyName: Key;
  playMode: PlayMode;
  onPress: (degree: ChordDegree) => void;
  onRelease: (degree: ChordDegree, pointerId: number) => void;
  disabled?: boolean;
}

export function ChordPad({
  activeDegrees,
  keyName,
  playMode,
  onPress,
  onRelease,
  disabled = false,
}: ChordPadProps) {
  const activePointerByDegree = useRef(new Map<ChordDegree, number>());
  const isDrum = playMode === 'drum';

  return (
    <div className={styles.pad} role="group" aria-label={isDrum ? 'Drum pad' : 'Chord pad'}>
      {CHORD_LAYOUT.map((row, rowIndex) => (
        <div key={rowIndex} className={styles.row}>
          {row.map((degree) => {
            const drumPad = DRUM_PAD_MAP[degree];
            const drumLabel = DRUM_LABELS[drumPad];
            const chordName = getChordName(degree, keyName);
            const keyLabel = DEGREE_TO_KEY[degree];
            const roleLabel = isDrum ? drumLabel : DEGREE_ROLE_LABELS[degree];
            const displayName = isDrum ? drumLabel : chordName;
            const ariaLabel = isDrum
              ? `${drumLabel}, key ${keyLabel}`
              : `Degree ${degree}, ${chordName}, key ${keyLabel}`;

            return (
              <button
                key={degree}
                type="button"
                className={`${styles.button} ${activeDegrees.has(degree) ? styles.active : ''}`}
                disabled={disabled}
                aria-label={ariaLabel}
                aria-pressed={activeDegrees.has(degree)}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  activePointerByDegree.current.set(degree, e.pointerId);
                  onPress(degree);
                }}
                onPointerUp={(e) => {
                  if (activePointerByDegree.current.get(degree) !== e.pointerId) {
                    return;
                  }
                  activePointerByDegree.current.delete(degree);
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  onRelease(degree, e.pointerId);
                }}
                onPointerCancel={(e) => {
                  if (activePointerByDegree.current.get(degree) !== e.pointerId) {
                    return;
                  }
                  activePointerByDegree.current.delete(degree);
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  onRelease(degree, e.pointerId);
                }}
                onContextMenu={(e) => e.preventDefault()}
              >
                <span className={styles.keyLabel} aria-hidden="true">
                  {keyLabel}
                </span>
                <span className={styles.chordLabel} aria-hidden="true">
                  {displayName}
                </span>
                <span className={styles.roleLabel} aria-hidden="true">
                  {roleLabel}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

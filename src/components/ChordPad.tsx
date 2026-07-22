import { useRef } from 'react';
import type { ChordDegree } from '../types';
import { CHORD_LAYOUT, DEGREE_TO_KEY } from '../types';
import styles from './ChordPad.module.css';

interface ChordPadProps {
  activeDegrees: Set<ChordDegree>;
  onPress: (degree: ChordDegree) => void;
  onRelease: (degree: ChordDegree, pointerId: number) => void;
  disabled?: boolean;
}

export function ChordPad({
  activeDegrees,
  onPress,
  onRelease,
  disabled = false,
}: ChordPadProps) {
  const activePointerByDegree = useRef(new Map<ChordDegree, number>());

  return (
    <div className={styles.pad}>
      {CHORD_LAYOUT.map((row, rowIndex) => (
        <div key={rowIndex} className={styles.row}>
          {row.map((degree) => (
            <button
              key={degree}
              type="button"
              className={`${styles.button} ${activeDegrees.has(degree) ? styles.active : ''}`}
              disabled={disabled}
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
              {DEGREE_TO_KEY[degree]}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

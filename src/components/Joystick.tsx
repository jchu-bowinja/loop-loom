import { MOD_LABELS } from '../constants/labels';
import type { JoystickDirection } from '../types';
import styles from './Joystick.module.css';

interface JoystickProps {
  direction: JoystickDirection;
  onDirectionChange: (direction: JoystickDirection) => void;
  onPress: () => void;
}

const DIRECTIONS: { id: JoystickDirection; arrow: string; className: string }[] = [
  { id: 'up-left', arrow: '↖', className: styles.upLeft },
  { id: 'up', arrow: '↑', className: styles.up },
  { id: 'up-right', arrow: '↗', className: styles.upRight },
  { id: 'left', arrow: '←', className: styles.left },
  { id: 'base', arrow: '●', className: styles.center },
  { id: 'right', arrow: '→', className: styles.right },
  { id: 'down-left', arrow: '↙', className: styles.downLeft },
  { id: 'down', arrow: '↓', className: styles.down },
  { id: 'down-right', arrow: '↘', className: styles.downRight },
];

export function Joystick({
  direction,
  onDirectionChange,
  onPress,
}: JoystickProps) {
  return (
    <div className={styles.wrapper} role="group" aria-label="Chord voicing joystick">
      <div className={styles.pad}>
        {DIRECTIONS.map((d) =>
          d.id === 'base' ? (
            <button
              key={d.id}
              type="button"
              className={`${styles.sector} ${styles.center} ${direction === 'base' ? styles.active : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                onDirectionChange('base');
                onPress();
              }}
              aria-label="Looper control — press to record or stop"
              aria-pressed={direction === 'base'}
            >
              <span className={styles.arrow} aria-hidden="true">
                {d.arrow}
              </span>
              <span className={styles.modLabel} aria-hidden="true">
                Looper
              </span>
            </button>
          ) : (
            <button
              key={d.id}
              type="button"
              className={`${styles.sector} ${d.className} ${direction === d.id ? styles.active : ''}`}
              onPointerDown={(e) => {
                e.preventDefault();
                onDirectionChange(d.id);
              }}
              aria-label={`${MOD_LABELS[d.id]} voicing`}
              aria-pressed={direction === d.id}
            >
              <span className={styles.arrow} aria-hidden="true">
                {d.arrow}
              </span>
              <span className={styles.modLabel} aria-hidden="true">
                {MOD_LABELS[d.id]}
              </span>
            </button>
          ),
        )}
      </div>
    </div>
  );
}

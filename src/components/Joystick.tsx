import type { JoystickDirection } from '../types';
import styles from './Joystick.module.css';

interface JoystickProps {
  direction: JoystickDirection;
  onDirectionChange: (direction: JoystickDirection) => void;
  onPress: () => void;
}

const DIRECTIONS: { id: JoystickDirection; label: string; className: string }[] = [
  { id: 'up-left', label: '↖', className: styles.upLeft },
  { id: 'up', label: '↑', className: styles.up },
  { id: 'up-right', label: '↗', className: styles.upRight },
  { id: 'left', label: '←', className: styles.left },
  { id: 'base', label: '●', className: styles.center },
  { id: 'right', label: '→', className: styles.right },
  { id: 'down-left', label: '↙', className: styles.downLeft },
  { id: 'down', label: '↓', className: styles.down },
  { id: 'down-right', label: '↘', className: styles.downRight },
];

export function Joystick({
  direction,
  onDirectionChange,
  onPress,
}: JoystickProps) {
  return (
    <div className={styles.wrapper}>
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
              aria-label="Joystick press"
            >
              {d.label}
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
              aria-label={`Joystick ${d.id}`}
            >
              {d.label}
            </button>
          ),
        )}
      </div>
    </div>
  );
}

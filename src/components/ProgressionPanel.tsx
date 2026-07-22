import { extractProgression } from '../audio/autoBass';
import type { ChordDegree, Key, LoopTrack } from '../types';
import styles from './ProgressionPanel.module.css';

interface ProgressionPanelProps {
  tracks: LoopTrack[];
  keyName: Key;
  onApplyStarter?: (degrees: number[]) => void;
  onAddBass?: () => void;
}

const STARTERS: { label: string; degrees: ChordDegree[] }[] = [
  { label: 'I – V – vi – IV', degrees: [1, 5, 6, 4] },
  { label: 'I – vi – IV – V', degrees: [1, 6, 4, 5] },
  { label: 'vi – IV – I – V', degrees: [6, 4, 1, 5] },
];

export function ProgressionPanel({
  tracks,
  keyName,
  onApplyStarter,
  onAddBass,
}: ProgressionPanelProps) {
  const source = tracks.find((t) => t.events.length > 0);
  const steps = source ? extractProgression(source.events, keyName) : [];

  return (
    <div className={styles.panel}>
      <h3 className={styles.title}>Progression</h3>

      {steps.length > 0 ? (
        <ol className={styles.list}>
          {steps.map((step, i) => (
            <li key={`${step.time}-${step.degree}-${i}`}>
              <span className={styles.time}>{step.time.toFixed(1)}s</span>
              <span className={styles.chord}>{step.name}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.empty}>Record a chord loop to see your progression here.</p>
      )}

      {onAddBass && steps.length > 0 && (
        <button type="button" className={styles.bassBtn} onClick={onAddBass}>
          Add auto-bass layer
        </button>
      )}

      {onApplyStarter && (
        <div className={styles.starters}>
          <span className={styles.starterLabel}>Try a starter:</span>
          {STARTERS.map((starter) => (
            <button
              key={starter.label}
              type="button"
              className={styles.starterBtn}
              onClick={() => onApplyStarter(starter.degrees)}
            >
              {starter.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

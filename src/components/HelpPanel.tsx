import styles from './HelpPanel.module.css';

interface HelpPanelProps {
  open: boolean;
  onClose: () => void;
}

export function HelpPanel({ open, onClose }: HelpPanelProps) {
  if (!open) return null;

  return (
    <div className={styles.backdrop} onClick={onClose} role="presentation">
      <div
        className={styles.panel}
        role="dialog"
        aria-labelledby="help-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <h2 id="help-title">Help & shortcuts</h2>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Close help">
            ×
          </button>
        </div>

        <section>
          <h3>Chord pad</h3>
          <p>U I O / J K L ; — degrees 2-4-6 / 1-3-5-7. Hold multiple keys or multitouch to stack chords.</p>
        </section>

        <section>
          <h3>Joystick mods</h3>
          <p>Q W E / A S D / Z X C — reshape a held chord. S returns to base voicing. Arrow keys also work.</p>
        </section>

        <section>
          <h3>Looper</h3>
          <ul>
            <li>Record — arm the looper (set bars, then start recording)</li>
            <li>Stop — finish the current recording</li>
            <li>Add layer — record another synced track while looping</li>
            <li>Space or joystick ● — same as the looper transport buttons</li>
            <li>1–6 — select tracks</li>
            <li>Cmd/Ctrl+Z — undo last looper change</li>
          </ul>
        </section>

        <section>
          <h3>Loop workflow</h3>
          <ol>
            <li>Press Record — looper enters WAITING</li>
            <li>Set bar count (+/−) — 4 bars recommended for beginners</li>
            <li>Press Record again — count-in, then capture your chords</li>
            <li>Press Stop — loop plays back</li>
            <li>Change sound, press Add layer to overdub</li>
          </ol>
        </section>

        <section>
          <h3>Projects & export</h3>
          <ul>
            <li>Save as project — name and autosave your session locally</li>
            <li>Export MIDI — open your loops in a DAW</li>
            <li>Copy share link — small sessions only (URL size limit)</li>
          </ul>
        </section>

        <section>
          <h3>Feedback</h3>
          <p>
            Found a bug or have an idea?{' '}
            <a
              href="https://github.com/your-org/loop-loom/issues/new"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open an issue on GitHub
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}

import { useRef, useState } from 'react';
import { MAX_IMPORT_BYTES } from '../audio/sessionValidation';
import type { InstrumentId, LoopTrack, LooperState, QuantizeGrid } from '../types';
import { INSTRUMENTS, QUANTIZE_LABELS } from '../types';
import styles from './LooperPanel.module.css';

interface LooperPanelProps {
  tracks: LoopTrack[];
  currentTrackIndex: number;
  looperState: LooperState;
  barCount: number;
  loopLengthSeconds: number;
  quantizeGrid: QuantizeGrid;
  canUndo: boolean;
  onSelectTrack: (index: number) => void;
  onCycleTrackInstrument: (index: number) => void;
  onSetTrackInstrument: (index: number, instrumentId: InstrumentId) => void;
  onToggleMute: (index: number) => void;
  onVolumeChange: (index: number, volume: number) => void;
  onClearTrack: () => void;
  onClearAll: () => void;
  onReplaceTrack: () => void;
  onUndo: () => void;
  onCycleQuantize: () => void;
  onExportSession: () => void;
  onImportSession: (json: string) => void;
  onAdjustBars: (delta: number) => void;
  onAdvanceLooper: () => void;
  onImportError?: (message: string) => void;
}

function trackLabel(state: LoopTrack['state'], looperState: LooperState, isCurrent: boolean): string {
  if (state === 'recording' || (looperState === 'record' && isCurrent)) return 'REC';
  if (looperState === 'syncing' && isCurrent) return 'SYNC';
  if (state === 'playing') return 'PLAY';
  if (state === 'waiting' && isCurrent) return 'WAIT';
  return '—';
}

export function LooperPanel({
  tracks,
  currentTrackIndex,
  looperState,
  barCount,
  loopLengthSeconds,
  quantizeGrid,
  canUndo,
  onSelectTrack,
  onCycleTrackInstrument,
  onSetTrackInstrument,
  onToggleMute,
  onVolumeChange,
  onClearTrack,
  onClearAll,
  onReplaceTrack,
  onUndo,
  onCycleQuantize,
  onExportSession,
  onImportSession,
  onAdjustBars,
  onAdvanceLooper,
  onImportError,
}: LooperPanelProps) {
  const currentTrack = tracks[currentTrackIndex];
  const importRef = useRef<HTMLInputElement>(null);
  const [expanded, setExpanded] = useState(
    () => !window.matchMedia('(max-width: 480px)').matches,
  );

  const currentHasContent = currentTrack.events.length > 0;
  const canReplace =
    looperState !== 'record' &&
    looperState !== 'syncing' &&
    looperState !== 'countIn' &&
    (currentHasContent || looperState === 'loop');

  const hasAnyContent = tracks.some((t) => t.events.length > 0);

  const handleClearTrack = () => {
    if (!currentHasContent) return;
    const message =
      currentTrackIndex === 0 && hasAnyContent
        ? 'Clear Track 1? Other layers will keep playing.'
        : `Clear Track ${currentTrackIndex + 1}? This cannot be undone except with Undo.`;
    if (!window.confirm(message)) return;
    onClearTrack();
  };

  const handleClearAll = () => {
    if (!hasAnyContent && looperState === 'off') return;
    if (!window.confirm('Clear all tracks and reset the looper?')) return;
    onClearAll();
  };

  const applyImport = (json: string) => {
    if (hasAnyContent || looperState !== 'off') {
      if (!window.confirm('Import will replace your current session. Continue?')) {
        return;
      }
    }
    onImportSession(json);
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;

    if (file.size > MAX_IMPORT_BYTES) {
      onImportError?.('That file is too large to import.');
      if (importRef.current) importRef.current.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result;
      if (typeof text === 'string') {
        applyImport(text);
      } else {
        onImportError?.('Could not read that file.');
      }
    };
    reader.onerror = () => {
      onImportError?.('Could not read that file.');
    };
    reader.readAsText(file);
    if (importRef.current) importRef.current.value = '';
  };

  return (
    <div className={styles.panel}>
      <div className={styles.transport}>
        {(looperState === 'off' || looperState === 'waiting' || looperState === 'countIn' || looperState === 'syncing') && (
          <button
            type="button"
            className={styles.recordBtn}
            onClick={onAdvanceLooper}
            aria-label={looperState === 'waiting' ? 'Start recording' : 'Arm looper'}
          >
            {looperState === 'waiting' || looperState === 'countIn' || looperState === 'syncing'
              ? '● Record'
              : '● Arm looper'}
          </button>
        )}
        {looperState === 'record' && (
          <button
            type="button"
            className={styles.stopBtn}
            onClick={onAdvanceLooper}
            aria-label="Stop recording"
          >
            ■ Stop
          </button>
        )}
        {looperState === 'loop' && (
          <button
            type="button"
            className={styles.layerBtn}
            onClick={onAdvanceLooper}
            aria-label="Add layer"
          >
            + Add layer
          </button>
        )}
        <span className={styles.transportHint}>
          {looperState === 'off' && 'Press to start looping'}
          {looperState === 'waiting' && 'Set bars below, then Record'}
          {looperState === 'record' && 'Recording…'}
          {looperState === 'loop' && 'Loop playing'}
        </span>
      </div>

      <div className={styles.tracks}>
        {tracks.map((track) => {
          const isCurrent = track.id === currentTrackIndex;
          const hasContent = track.events.length > 0;
          const label = trackLabel(track.state, looperState, isCurrent);

          return (
            <button
              key={track.id}
              type="button"
              className={`${styles.track} ${isCurrent ? styles.current : ''} ${hasContent ? styles.filled : ''} ${track.state === 'recording' ? styles.recording : ''}`}
              onClick={() => onSelectTrack(track.id)}
            >
              <span className={styles.trackNum}>T{track.id + 1}</span>
              <span className={styles.trackKey}>{track.id + 1}</span>
              <span className={styles.trackState}>{label}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className={styles.expandToggle}
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        {expanded ? '▼ Looper controls' : '▶ Looper controls'}
      </button>

      {expanded && (
        <div className={styles.expandedBody}>
          <div className={styles.trackSound}>
            <label className={styles.soundLabel}>
              T{currentTrackIndex + 1} sound
              <select
                className={styles.soundSelect}
                value={currentTrack.instrumentId}
                onChange={(e) =>
                  onSetTrackInstrument(currentTrackIndex, e.target.value as InstrumentId)
                }
              >
                {INSTRUMENTS.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className={styles.soundCycle}
              onClick={() => onCycleTrackInstrument(currentTrackIndex)}
            >
              Next →
            </button>
          </div>

          {looperState === 'waiting' && (
            <div className={styles.barControl}>
              <span>Loop bars: {barCount === 0 ? 'Free' : barCount}</span>
              <div>
                <button type="button" onClick={() => onAdjustBars(-1)}>
                  −
                </button>
                <button type="button" onClick={() => onAdjustBars(1)}>
                  +
                </button>
              </div>
            </div>
          )}

          <div className={styles.quantizeRow}>
            <span>Quantize</span>
            <button type="button" onClick={onCycleQuantize}>
              {QUANTIZE_LABELS[quantizeGrid]}
            </button>
          </div>

          {loopLengthSeconds > 0 && (
            <p className={styles.loopInfo}>
              Loop: {loopLengthSeconds.toFixed(1)}s
            </p>
          )}

          <div className={styles.mixer}>
            {tracks.map((track) =>
              track.events.length > 0 ? (
                <div key={track.id} className={styles.mixerRow}>
                  <span>T{track.id + 1}</span>
                  <select
                    className={styles.mixerSound}
                    value={track.instrumentId}
                    onChange={(e) =>
                      onSetTrackInstrument(track.id, e.target.value as InstrumentId)
                    }
                    title={`T${track.id + 1} instrument`}
                  >
                    {INSTRUMENTS.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={track.muted ? styles.muted : ''}
                    onClick={() => onToggleMute(track.id)}
                  >
                    {track.muted ? 'Unmute' : 'Mute'}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={track.volume}
                    onChange={(e) => onVolumeChange(track.id, Number(e.target.value))}
                  />
                </div>
              ) : null,
            )}
          </div>

          <div className={styles.actions}>
            <button type="button" onClick={onReplaceTrack} disabled={!canReplace}>
              Replace track
            </button>
            <button type="button" onClick={onUndo} disabled={!canUndo}>
              Undo
            </button>
            <button type="button" onClick={handleClearTrack} disabled={!currentHasContent}>
              Clear track
            </button>
            <button type="button" onClick={handleClearAll}>
              Clear all
            </button>
          </div>

          <div className={styles.sessionRow}>
            <button type="button" onClick={onExportSession}>
              Export JSON
            </button>
            <button type="button" onClick={() => importRef.current?.click()}>
              Import JSON
            </button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className={styles.hiddenFile}
              onChange={(e) => handleImportFile(e.target.files?.[0])}
            />
          </div>
        </div>
      )}
    </div>
  );
}

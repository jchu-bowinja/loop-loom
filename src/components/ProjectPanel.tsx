import { useEffect, useState } from 'react';
import { encodeShareUrl, downloadMidi } from '../audio/midiExport';
import { listProjects } from '../audio/projects';
import type { ActiveProjectInfo } from '../types';
import styles from './ProjectPanel.module.css';

interface ProjectPanelProps {
  activeProject: ActiveProjectInfo | null;
  lastSavedAt: string | null;
  onCreateProject: (name: string) => boolean;
  onLoadProject: (id: string) => boolean;
  onRenameProject: (name: string) => boolean;
  onGetState: () => import('../audio/storage').PersistedState;
  onShare?: (url: string) => void;
  onShareError?: (message: string) => void;
}

export function ProjectPanel({
  activeProject,
  lastSavedAt,
  onCreateProject,
  onLoadProject,
  onRenameProject,
  onGetState,
  onShare,
  onShareError,
}: ProjectPanelProps) {
  const [nameInput, setNameInput] = useState(activeProject?.name ?? '');
  const projects = listProjects();

  useEffect(() => {
    setNameInput(activeProject?.name ?? '');
  }, [activeProject?.id, activeProject?.name]);

  const handleCreate = () => {
    const name = nameInput.trim() || 'Untitled';
    if (onCreateProject(name)) {
      setNameInput(name);
    }
  };

  const handleRename = () => {
    if (!activeProject) return;
    onRenameProject(nameInput.trim() || activeProject.name);
  };

  const handleShare = async () => {
    const url = encodeShareUrl(onGetState());
    if (!url) {
      onShareError?.('Session is too large to share as a link. Try exporting JSON instead.');
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      onShare?.('Share link copied to clipboard.');
    } catch {
      onShareError?.('Could not copy link — try Export JSON instead.');
    }
  };

  const handleExportMidi = () => {
    downloadMidi(onGetState());
  };

  return (
    <div className={styles.panel}>
      <div className={styles.row}>
        <label className={styles.label}>
          Project name
          <input
            className={styles.input}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Untitled"
          />
        </label>
        {!activeProject ? (
          <button type="button" className={styles.btn} onClick={handleCreate}>
            Save as project
          </button>
        ) : (
          <button type="button" className={styles.btn} onClick={handleRename}>
            Rename
          </button>
        )}
      </div>

      {lastSavedAt && (
        <p className={styles.saved}>Autosaved {new Date(lastSavedAt).toLocaleTimeString()}</p>
      )}

      {projects.length > 0 && (
        <label className={styles.label}>
          Open project
          <select
            className={styles.select}
            value={activeProject?.id ?? ''}
            onChange={(e) => e.target.value && onLoadProject(e.target.value)}
          >
            <option value="">— Select —</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className={styles.exportRow}>
        <button type="button" className={styles.btnSecondary} onClick={handleExportMidi}>
          Export MIDI
        </button>
        <button type="button" className={styles.btnSecondary} onClick={handleShare}>
          Copy share link
        </button>
      </div>
    </div>
  );
}

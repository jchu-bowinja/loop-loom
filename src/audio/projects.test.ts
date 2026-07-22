import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PersistedState } from './storage';
import {
  createProject,
  deleteProject,
  getActiveProjectId,
  listProjects,
  loadProject,
  renameProject,
  saveProject,
} from './projects';

const sampleState = (): PersistedState => ({
  settings: {
    key: 'C',
    octave: 0,
    instrumentId: 'piano',
    bpm: 120,
    playMode: 'play',
    strumSpeed: 'medium',
    arpPattern: 'up',
    arpRate: '1/8',
    reverbOn: false,
    delaySetting: 'off',
  },
  tracks: Array.from({ length: 6 }, (_, id) => ({
    id,
    events: [],
    instrumentId: 'piano' as const,
    muted: false,
    volume: 0.8,
  })),
  barCount: 4,
  loopLengthSeconds: 8,
  quantizeGrid: '1/8',
});

describe('projects', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
      clear: () => {
        store.clear();
      },
    });
    vi.stubGlobal('crypto', {
      randomUUID: () => 'test-project-id',
    });
  });

  it('creates and lists projects', () => {
    const result = createProject('My Loop', sampleState());
    expect(result.ok).toBe(true);

    const projects = listProjects();
    expect(projects).toHaveLength(1);
    expect(projects[0].name).toBe('My Loop');
    expect(getActiveProjectId()).toBe('test-project-id');
  });

  it('loads saved project state', () => {
    createProject('Saved', sampleState());
    const loaded = loadProject('test-project-id');
    expect(loaded?.settings.key).toBe('C');
    expect(loaded?.barCount).toBe(4);
  });

  it('renames a project', () => {
    createProject('Old name', sampleState());
    renameProject('test-project-id', 'New name');
    expect(listProjects()[0].name).toBe('New name');
  });

  it('deletes a project', () => {
    createProject('Delete me', sampleState());
    deleteProject('test-project-id');
    expect(listProjects()).toHaveLength(0);
    expect(loadProject('test-project-id')).toBeNull();
  });

  it('updates existing project on save', () => {
    createProject('First', sampleState());
    const updated = { ...sampleState(), barCount: 8 };
    const saved = saveProject('test-project-id', 'First', updated);
    expect(saved.ok).toBe(true);
    expect(loadProject('test-project-id')?.barCount).toBe(8);
  });
});

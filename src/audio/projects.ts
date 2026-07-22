import type { PersistedState } from './storage';
import { validatePersistedState } from './sessionValidation';

const INDEX_KEY = 'loop-loom-project-index';
const ACTIVE_PROJECT_KEY = 'loop-loom-active-project-id';
const PROJECT_PREFIX = 'loop-loom-project-';

export interface ProjectMeta {
  id: string;
  name: string;
  updatedAt: string;
}

export type ProjectSaveError = 'quota_exceeded' | 'unavailable';

function readIndex(): ProjectMeta[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ProjectMeta[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeIndex(index: ProjectMeta[]): ProjectSaveError | null {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(index));
    return null;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      return 'quota_exceeded';
    }
    return 'unavailable';
  }
}

export function listProjects(): ProjectMeta[] {
  return readIndex().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getActiveProjectId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PROJECT_KEY);
  } catch {
    return null;
  }
}

export function setActiveProjectId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_PROJECT_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_PROJECT_KEY);
    }
  } catch {
    // ignore
  }
}

export function loadProject(id: string): PersistedState | null {
  try {
    const raw = localStorage.getItem(`${PROJECT_PREFIX}${id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    const result = validatePersistedState(parsed);
    return result.ok ? result.state : null;
  } catch {
    return null;
  }
}

export function saveProject(
  id: string,
  name: string,
  state: PersistedState,
): { ok: true } | { ok: false; error: ProjectSaveError } {
  try {
    localStorage.setItem(`${PROJECT_PREFIX}${id}`, JSON.stringify(state));
  } catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      return { ok: false, error: 'quota_exceeded' };
    }
    return { ok: false, error: 'unavailable' };
  }

  const index = readIndex();
  const updatedAt = new Date().toISOString();
  const existing = index.find((p) => p.id === id);
  if (existing) {
    existing.name = name;
    existing.updatedAt = updatedAt;
  } else {
    index.push({ id, name, updatedAt });
  }

  const indexError = writeIndex(index);
  if (indexError) {
    return { ok: false, error: indexError };
  }

  setActiveProjectId(id);
  return { ok: true };
}

export function createProject(name: string, state: PersistedState): ReturnType<typeof saveProject> {
  const id = crypto.randomUUID();
  return saveProject(id, name, state);
}

export function deleteProject(id: string): void {
  try {
    localStorage.removeItem(`${PROJECT_PREFIX}${id}`);
    const index = readIndex().filter((p) => p.id !== id);
    writeIndex(index);
    if (getActiveProjectId() === id) {
      setActiveProjectId(null);
    }
  } catch {
    // ignore
  }
}

export function renameProject(id: string, name: string): void {
  const index = readIndex();
  const project = index.find((p) => p.id === id);
  if (!project) return;
  project.name = name;
  project.updatedAt = new Date().toISOString();
  writeIndex(index);
}

export function duplicateProject(id: string): string | null {
  const state = loadProject(id);
  if (!state) return null;
  const source = readIndex().find((p) => p.id === id);
  const name = source ? `${source.name} copy` : 'Copy';
  const result = createProject(name, state);
  return result.ok ? getActiveProjectId() : null;
}

export function generateProjectId(): string {
  return crypto.randomUUID();
}

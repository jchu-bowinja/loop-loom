export type AnalyticsEvent =
  | 'start_completed'
  | 'first_chord'
  | 'first_loop'
  | 'second_layer'
  | 'project_reopened'
  | 'export';

const STORAGE_KEY = 'loop-loom-analytics';

/** Coarse, privacy-safe product events — never records chord or session content. */
export function trackEvent(name: AnalyticsEvent): void {
  if (import.meta.env.DEV) {
    console.debug('[analytics]', name);
  }

  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const counts: Record<string, number> = raw ? JSON.parse(raw) : {};
    counts[name] = (counts[name] ?? 0) + 1;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(counts));
  } catch {
    // ignore
  }
}

export function getAnalyticsCounts(): Record<string, number> {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

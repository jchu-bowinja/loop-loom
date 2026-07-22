import * as Tone from 'tone';

export interface BrowserSupport {
  supported: boolean;
  message: string | null;
}

function hasWebAudio(): boolean {
  if (typeof window === 'undefined') return true;
  const w = window as Window & { webkitAudioContext?: typeof AudioContext };
  return typeof AudioContext !== 'undefined' || typeof w.webkitAudioContext !== 'undefined';
}

export function checkBrowserSupport(): BrowserSupport {
  if (typeof window === 'undefined') {
    return { supported: true, message: null };
  }

  const missing: string[] = [];

  if (!hasWebAudio()) {
    missing.push('Web Audio');
  }

  if (!window.PointerEvent) {
    missing.push('pointer input');
  }

  if (typeof localStorage === 'undefined') {
    missing.push('local storage');
  }

  if (missing.length === 0) {
    return { supported: true, message: null };
  }

  return {
    supported: false,
    message: `This browser is missing ${missing.join(', ')}. Try the latest Chrome, Edge, or Firefox.`,
  };
}

export async function resumeAudioContext(): Promise<boolean> {
  try {
    const ctx = Tone.getContext().rawContext;
    if (ctx.state !== 'running') {
      await ctx.resume();
    }
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

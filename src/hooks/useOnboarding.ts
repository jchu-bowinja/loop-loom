const ONBOARDING_KEY = 'loop-loom-onboarding-v1';

export type OnboardingStep = 'play' | 'mod' | 'loop' | 'done';

export function isOnboardingComplete(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_KEY) === 'done';
  } catch {
    return true;
  }
}

export function markOnboardingComplete(): void {
  try {
    localStorage.setItem(ONBOARDING_KEY, 'done');
  } catch {
    // ignore
  }
}

export const ONBOARDING_STEPS: {
  id: OnboardingStep;
  title: string;
  body: string;
}[] = [
  {
    id: 'play',
    title: 'Step 1 — Play a chord',
    body: 'Press any pad button (or U I O / J K L ;). Every button plays a chord that fits together.',
  },
  {
    id: 'mod',
    title: 'Step 2 — Shape the chord',
    body: 'Hold a pad button, then push the joystick (or Q W E / A S D / Z X C) to change the voicing.',
  },
  {
    id: 'loop',
    title: 'Step 3 — Record a loop',
    body: 'Press Record, play a progression, then Stop. Set 4 bars in the looper panel for a count-in.',
  },
];

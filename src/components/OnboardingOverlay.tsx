import type { OnboardingStep } from '../hooks/useOnboarding';
import { ONBOARDING_STEPS } from '../hooks/useOnboarding';
import styles from './OnboardingOverlay.module.css';

interface OnboardingOverlayProps {
  step: OnboardingStep;
  onSkip: () => void;
}

export function OnboardingOverlay({ step, onSkip }: OnboardingOverlayProps) {
  if (step === 'done') return null;

  const current = ONBOARDING_STEPS.find((s) => s.id === step);
  const stepIndex = ONBOARDING_STEPS.findIndex((s) => s.id === step);

  if (!current) return null;

  return (
    <div
      className={`${styles.overlay} ${styles[`placement_${step}`]}`}
      role="dialog"
      aria-labelledby="onboarding-title"
    >
      <div className={styles.card}>
        <p className={styles.stepCount}>
          {stepIndex + 1} of {ONBOARDING_STEPS.length}
        </p>
        <h2 id="onboarding-title" className={styles.title}>
          {current.title}
        </h2>
        <p className={styles.body}>{current.body}</p>
        {(step === 'play' || step === 'mod') && (
          <p className={styles.hint} aria-hidden="true">
            ↓ Try it on the pad below
          </p>
        )}
        {step === 'loop' && (
          <p className={styles.hint} aria-hidden="true">
            ↑ Looper controls are just above the pad
          </p>
        )}
        <button type="button" className={styles.skipBtn} onClick={onSkip}>
          Skip tutorial
        </button>
      </div>
    </div>
  );
}

import type { Notice } from '../hooks/useNotice';
import styles from './NoticeBar.module.css';

interface NoticeBarProps {
  notice: Notice | null;
  onDismiss: () => void;
}

export function NoticeBar({ notice, onDismiss }: NoticeBarProps) {
  if (!notice) return null;

  return (
    <div
      className={`${styles.bar} ${styles[notice.variant]}`}
      role={notice.variant === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      <span className={styles.message}>{notice.message}</span>
      <button type="button" className={styles.dismiss} onClick={onDismiss} aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}

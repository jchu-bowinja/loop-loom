import { useCallback, useRef, useState } from 'react';

export type NoticeVariant = 'info' | 'error' | 'success';

export interface Notice {
  id: number;
  message: string;
  variant: NoticeVariant;
}

const DEFAULT_DURATION_MS = 5000;

export function useNotice() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const nextId = useRef(0);
  const timerRef = useRef<number | null>(null);

  const clearNotice = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setNotice(null);
  }, []);

  const showNotice = useCallback(
    (message: string, variant: NoticeVariant = 'info', durationMs = DEFAULT_DURATION_MS) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }

      const id = nextId.current + 1;
      nextId.current = id;
      setNotice({ id, message, variant });

      if (durationMs > 0) {
        timerRef.current = window.setTimeout(() => {
          setNotice((current) => (current?.id === id ? null : current));
          timerRef.current = null;
        }, durationMs);
      }
    },
    [],
  );

  return { notice, showNotice, clearNotice };
}

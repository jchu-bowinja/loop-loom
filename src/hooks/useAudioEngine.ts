import { useEffect, useState } from 'react';
import { getEngine } from '../audio/engine';
import type { EngineSnapshot } from '../types';

export function useAudioEngine() {
  const [snapshot, setSnapshot] = useState<EngineSnapshot>(() =>
    getEngine().getSnapshot(),
  );

  useEffect(() => {
    return getEngine().subscribe(setSnapshot);
  }, []);

  return {
    snapshot,
    engine: getEngine(),
  };
}

import { useCallback, useRef, useState } from 'react';
import type { ChordDegree } from '../types';
import type { VisualBlock } from '../components/ChordVisualizer';

const PRUNE_MS = 15_000;

export function useChordHistory() {
  const [blocks, setBlocks] = useState<VisualBlock[]>([]);
  const nextId = useRef(0);
  const openBlockByDegree = useRef(new Map<ChordDegree, number>());

  const startBlock = useCallback((degree: ChordDegree, name: string) => {
    const id = nextId.current++;
    const block: VisualBlock = {
      id,
      degree,
      name,
      startMs: performance.now(),
      endMs: null,
    };
    openBlockByDegree.current.set(degree, id);
    setBlocks((prev) => {
      const cutoff = performance.now() - PRUNE_MS;
      return [...prev.filter((b) => (b.endMs ?? performance.now()) > cutoff), block];
    });
    return id;
  }, []);

  const endBlock = useCallback((degree: ChordDegree) => {
    const id = openBlockByDegree.current.get(degree);
    if (id === undefined) return;
    openBlockByDegree.current.delete(degree);
    const endMs = performance.now();
    setBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, endMs } : b)),
    );
  }, []);

  const updateBlockName = useCallback((degree: ChordDegree, name: string) => {
    const id = openBlockByDegree.current.get(degree);
    if (id === undefined) return;
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, name } : b)));
  }, []);

  return { blocks, startBlock, endBlock, updateBlockName };
}

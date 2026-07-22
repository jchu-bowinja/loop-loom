import { useEffect, useRef, useState } from 'react';
import type { ChordDegree, LooperState } from '../types';
import { DEGREE_TO_KEY } from '../types';
import styles from './ChordVisualizer.module.css';

export interface VisualBlock {
  id: number;
  degree: ChordDegree;
  name: string;
  startMs: number;
  endMs: number | null;
}

interface ChordVisualizerProps {
  blocks: VisualBlock[];
  keyLabel: string;
  instrumentLabel: string;
  playModeLabel: string;
  chordName: string | null;
  looperLabel: string;
  looperState: LooperState;
}

/** Pad order top → bottom (2-4-6 / 1-3-5-7) */
const ROW_ORDER: ChordDegree[] = [2, 4, 6, 1, 3, 5, 7];

const DEGREE_COLORS: Record<ChordDegree, string> = {
  1: '#5dff8a',
  2: '#7ee8a0',
  3: '#ffd54f',
  4: '#64b5f6',
  5: '#ff8a65',
  6: '#ce93d8',
  7: '#ef5350',
};

const WINDOW_MS = 10_000;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = () => setReduced(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return reduced;
}

export function ChordVisualizer({
  blocks,
  keyLabel,
  instrumentLabel,
  playModeLabel,
  chordName,
  looperLabel,
  looperState,
}: ChordVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const reducedMotion = usePrefersReducedMotion();
  const [pageVisible, setPageVisible] = useState(() =>
    typeof document === 'undefined' ? true : !document.hidden,
  );

  useEffect(() => {
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const isActive =
    looperState === 'record' ||
    looperState === 'countIn' ||
    looperState === 'syncing' ||
    looperState === 'loop';

  const hasLiveBlocks = blocks.some((b) => b.endMs === null);
  const shouldAnimate =
    pageVisible && !reducedMotion && (hasLiveBlocks || isActive || blocks.length > 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      if (!shouldAnimate) {
        if (now - lastDraw > 500) {
          lastDraw = now;
          renderFrame(ctx, canvas, performance.now());
        }
        frame = requestAnimationFrame(draw);
        return;
      }

      renderFrame(ctx, canvas, now);
      frame = requestAnimationFrame(draw);
    };

    const renderFrame = (
      context: CanvasRenderingContext2D,
      canvasEl: HTMLCanvasElement,
      now: number,
    ) => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvasEl.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;

      if (canvasEl.width !== w * dpr || canvasEl.height !== h * dpr) {
        canvasEl.width = w * dpr;
        canvasEl.height = h * dpr;
      }

      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, w, h);

      const labelW = 18;
      const padX = 6;
      const padY = 4;
      const gridTop = padY;
      const gridH = h - gridTop - padY;
      const rowH = gridH / ROW_ORDER.length;
      const gridW = w - labelW - padX * 2;

      context.fillStyle = '#0a0f0a';
      context.fillRect(0, 0, w, h);

      ROW_ORDER.forEach((degree, i) => {
        const y = gridTop + i * rowH;
        context.fillStyle = i % 2 === 0 ? '#0e140e' : '#0a0f0a';
        context.fillRect(labelW + padX, y, gridW, rowH);

        context.fillStyle = '#3a5a3a';
        context.font = '600 10px "Courier New", monospace';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(DEGREE_TO_KEY[degree], labelW / 2 + padX / 2, y + rowH / 2);
      });

      const windowStart = now - WINDOW_MS;
      context.strokeStyle = '#1a2a1a';
      context.lineWidth = 1;
      for (let t = Math.ceil(windowStart / 1000) * 1000; t <= now; t += 1000) {
        const x = labelW + padX + ((t - windowStart) / WINDOW_MS) * gridW;
        context.beginPath();
        context.moveTo(x, gridTop);
        context.lineTo(x, gridTop + gridH);
        context.stroke();
      }

      for (const block of blocksRef.current) {
        const end = block.endMs ?? now;
        if (end < windowStart || block.startMs > now) continue;

        const rowIndex = ROW_ORDER.indexOf(block.degree);
        if (rowIndex === -1) continue;

        const x0 =
          labelW + padX + ((Math.max(block.startMs, windowStart) - windowStart) / WINDOW_MS) * gridW;
        const x1 = labelW + padX + ((Math.min(end, now) - windowStart) / WINDOW_MS) * gridW;
        const bw = Math.max(x1 - x0, 2);
        const y = gridTop + rowIndex * rowH + 2;
        const bh = rowH - 4;

        const color = DEGREE_COLORS[block.degree];
        context.fillStyle = block.endMs === null ? color : color + '99';
        context.fillRect(x0, y, bw, bh);

        if (bw > 28) {
          context.fillStyle = block.endMs === null ? '#0a0f0a' : '#e8f5e9';
          context.font = '600 9px "Courier New", monospace';
          context.textAlign = 'left';
          context.textBaseline = 'middle';
          context.fillText(block.name, x0 + 4, y + bh / 2);
        }
      }

      const playX = labelW + padX + gridW;
      context.strokeStyle = '#5dff8a';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(playX, gridTop);
      context.lineTo(playX, gridTop + gridH);
      context.stroke();
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [shouldAnimate]);

  const recentBlocks = [...blocks]
    .sort((a, b) => b.startMs - a.startMs)
    .slice(0, 6);

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <span className={styles.meta}>
          {keyLabel} · {instrumentLabel} · {playModeLabel}
        </span>
        <span className={`${styles.looper} ${isActive ? styles.looperActive : ''}`}>
          {looperLabel}
        </span>
      </div>
      <div className={`${styles.chordDisplay} ${chordName ? styles.chordActive : ''}`}>
        {chordName ?? '—'}
      </div>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        role="img"
        aria-label="Chord timeline visualizer"
      />
      {recentBlocks.length > 0 && (
        <ul className={styles.blockList} aria-label="Recent chords played">
          {recentBlocks.map((block) => (
            <li key={block.id}>
              <span className={styles.blockKey}>{DEGREE_TO_KEY[block.degree]}</span>
              <span>{block.name}</span>
              {block.endMs === null && <span className={styles.blockLive}>live</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

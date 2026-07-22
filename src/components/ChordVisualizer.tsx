import { useEffect, useRef } from 'react';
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const now = performance.now();
      const labelW = 18;
      const padX = 6;
      const padY = 4;
      const gridTop = padY;
      const gridH = h - gridTop - padY;
      const rowH = gridH / ROW_ORDER.length;
      const gridW = w - labelW - padX * 2;

      ctx.fillStyle = '#0a0f0a';
      ctx.fillRect(0, 0, w, h);

      ROW_ORDER.forEach((degree, i) => {
        const y = gridTop + i * rowH;
        ctx.fillStyle = i % 2 === 0 ? '#0e140e' : '#0a0f0a';
        ctx.fillRect(labelW + padX, y, gridW, rowH);

        ctx.fillStyle = '#3a5a3a';
        ctx.font = '600 10px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(DEGREE_TO_KEY[degree], labelW / 2 + padX / 2, y + rowH / 2);
      });

      const windowStart = now - WINDOW_MS;
      ctx.strokeStyle = '#1a2a1a';
      ctx.lineWidth = 1;
      for (let t = Math.ceil(windowStart / 1000) * 1000; t <= now; t += 1000) {
        const x = labelW + padX + ((t - windowStart) / WINDOW_MS) * gridW;
        ctx.beginPath();
        ctx.moveTo(x, gridTop);
        ctx.lineTo(x, gridTop + gridH);
        ctx.stroke();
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
        ctx.fillStyle = block.endMs === null ? color : color + '99';
        ctx.fillRect(x0, y, bw, bh);

        if (bw > 28) {
          ctx.fillStyle = block.endMs === null ? '#0a0f0a' : '#e8f5e9';
          ctx.font = '600 9px "Courier New", monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(block.name, x0 + 4, y + bh / 2);
        }
      }

      const playX = labelW + padX + gridW;
      ctx.strokeStyle = '#5dff8a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playX, gridTop);
      ctx.lineTo(playX, gridTop + gridH);
      ctx.stroke();

      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  const isActive =
    looperState === 'record' ||
    looperState === 'countIn' ||
    looperState === 'syncing' ||
    looperState === 'loop';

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
      <canvas ref={canvasRef} className={styles.canvas} aria-label="Chord timeline visualizer" />
    </div>
  );
}

import type { LoopEvent, QuantizeGrid } from '../types';

export function gridStepSeconds(grid: QuantizeGrid, bpm: number): number | null {
  if (grid === 'off') return null;
  const beatSec = 60 / bpm;
  return grid === '1/8' ? beatSec / 2 : beatSec / 4;
}

/** Snap event times to the nearest grid step within the loop. */
export function quantizeLoopEvents(
  events: LoopEvent[],
  bpm: number,
  grid: QuantizeGrid,
  loopLength: number,
): LoopEvent[] {
  const step = gridStepSeconds(grid, bpm);
  if (!step || events.length === 0) return events;

  return events
    .map((event) => {
      let time = Math.round(event.time / step) * step;
      if (loopLength > 0) {
        time = ((time % loopLength) + loopLength) % loopLength;
        time = Math.min(time, loopLength - 0.001);
      } else {
        time = Math.max(0, time);
      }
      return { ...event, time };
    })
    .sort((a, b) => a.time - b.time || (a.type === 'off' ? 1 : -1));
}

import { describe, expect, it } from 'vitest';
import { gridStepSeconds, quantizeLoopEvents } from './quantize';
import type { LoopEvent } from '../types';

describe('gridStepSeconds', () => {
  it('returns null when quantize is off', () => {
    expect(gridStepSeconds('off', 120)).toBeNull();
  });

  it('computes eighth and sixteenth steps at 120 BPM', () => {
    expect(gridStepSeconds('1/8', 120)).toBeCloseTo(0.25);
    expect(gridStepSeconds('1/16', 120)).toBeCloseTo(0.125);
  });
});

describe('quantizeLoopEvents', () => {
  const events: LoopEvent[] = [
    { time: 0.23, degree: 1, mod: 'base', type: 'on' },
    { time: 1.02, degree: 1, mod: 'base', type: 'off' },
  ];

  it('returns events unchanged when grid is off', () => {
    expect(quantizeLoopEvents(events, 120, 'off', 4)).toEqual(events);
  });

  it('snaps times to the nearest grid step', () => {
    const quantized = quantizeLoopEvents(events, 120, '1/8', 4);
    expect(quantized[0].time).toBeCloseTo(0.25);
    expect(quantized[1].time).toBeCloseTo(1);
  });

  it('wraps times within loop length', () => {
    const wrapped: LoopEvent[] = [
      { time: 3.9, degree: 5, mod: 'base', type: 'on' },
    ];
    const quantized = quantizeLoopEvents(wrapped, 120, '1/8', 4);
    expect(quantized[0].time).toBeLessThan(4);
  });
});

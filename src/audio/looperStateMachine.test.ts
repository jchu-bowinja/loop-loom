import { describe, expect, it } from 'vitest';
import { getLooperAdvanceAction } from './looperStateMachine';

describe('getLooperAdvanceAction', () => {
  it('enters waiting from off', () => {
    expect(getLooperAdvanceAction('off', { syncScheduled: false })).toBe('enter_waiting');
  });

  it('arms recording from waiting when not syncing', () => {
    expect(getLooperAdvanceAction('waiting', { syncScheduled: false })).toBe('arm_recording');
  });

  it('noops from waiting when sync is scheduled', () => {
    expect(getLooperAdvanceAction('waiting', { syncScheduled: true })).toBe('noop');
  });

  it('stops recording from record state', () => {
    expect(getLooperAdvanceAction('record', { syncScheduled: false })).toBe('stop_recording');
  });

  it('arms next layer from loop state', () => {
    expect(getLooperAdvanceAction('loop', { syncScheduled: false })).toBe('arm_next_layer');
  });

  it('noops during count-in and syncing', () => {
    expect(getLooperAdvanceAction('countIn', { syncScheduled: false })).toBe('noop');
    expect(getLooperAdvanceAction('syncing', { syncScheduled: false })).toBe('noop');
  });
});

import type { LooperState } from '../types';

export type LooperAdvanceAction =
  | 'enter_waiting'
  | 'arm_recording'
  | 'stop_recording'
  | 'arm_next_layer'
  | 'noop';

/** Pure mapping from looper state + guards to the next engine action. */
export function getLooperAdvanceAction(
  state: LooperState,
  options: { syncScheduled: boolean },
): LooperAdvanceAction {
  switch (state) {
    case 'off':
      return 'enter_waiting';
    case 'waiting':
      return options.syncScheduled ? 'noop' : 'arm_recording';
    case 'syncing':
    case 'countIn':
      return 'noop';
    case 'record':
      return 'stop_recording';
    case 'loop':
      return 'arm_next_layer';
  }
}

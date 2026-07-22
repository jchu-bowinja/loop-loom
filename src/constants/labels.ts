import type { JoystickDirection } from '../types';

export const MOD_LABELS: Record<JoystickDirection, string> = {
  base: 'Base',
  up: 'Maj/Min',
  'up-right': 'Dom 7',
  right: 'Maj 7',
  'down-right': 'Add 9',
  down: 'Sus 4',
  'down-left': '6/Sus2',
  left: 'Dim',
  'up-left': 'Aug',
};

export const DEGREE_ROLE_LABELS: Record<number, string> = {
  1: 'Home',
  2: 'ii',
  3: 'iii',
  4: 'IV',
  5: 'V',
  6: 'vi',
  7: 'vii°',
};

import type { MotionChoice, ThemeChoice } from './types'

export const THEME_CHOICES: ThemeChoice[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

export const MOTION_CHOICES: MotionChoice[] = [
  { value: 'system', label: 'System' },
  { value: 'reduce', label: 'Reduced' },
]

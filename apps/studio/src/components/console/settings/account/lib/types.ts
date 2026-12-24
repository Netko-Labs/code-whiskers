import type { MotionPreference } from '@/shared/motion'

export type ThemeValue = 'system' | 'light' | 'dark'

export type ThemeChoice = {
  value: ThemeValue
  label: string
}

export type MotionChoice = {
  value: MotionPreference
  label: string
}

import type { SettingOrigin } from '@/integrations/studio-api'
import type { OriginText } from './types'

/** A line that is too long ends after the dot between two facts and never starts with it. */
export const endLinesOnDots = (text: string): string => text.replaceAll(' · ', '\u00a0· ')

/** Who said so: this page, a variable of the worker by name, or nobody. */
export function originText({ source, variable }: SettingOrigin): OriginText {
  const plain = (before: string): OriginText => ({ before, variable: null, after: '' })
  if (source === 'env') return { before: 'From ', variable, after: ' in the worker’s env' }
  if (source === 'reviewer') return plain('Same as reviews')
  if (source === 'console') {
    return variable ? { before: 'Set here. ', variable, after: ' is ignored' } : plain('Set here')
  }
  return variable
    ? { before: 'Default. ', variable, after: ' is for another provider' }
    : plain('Default')
}

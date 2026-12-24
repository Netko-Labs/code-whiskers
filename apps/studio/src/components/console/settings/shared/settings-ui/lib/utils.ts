import type { SettingOrigin } from '@/integrations/studio-api'
import type { OriginText } from './types'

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

const FOCUSABLE_BY_SCRIPT = '[tabindex="-1"]'

/** Where the focus can go once an element is gone: what is around it, nearest first. */
export function focusableAround(element: Element | null): HTMLElement[] {
  const places: HTMLElement[] = []
  let place = element?.closest<HTMLElement>(FOCUSABLE_BY_SCRIPT)
  while (place) {
    places.push(place)
    place = place.parentElement?.closest<HTMLElement>(FOCUSABLE_BY_SCRIPT)
  }
  return places
}

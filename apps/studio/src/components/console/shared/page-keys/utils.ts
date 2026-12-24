import type { JumpPart } from './types'

const NEVER = Number.NEGATIVE_INFINITY

/** Menus and dialogs read their own keys. */
const OVERLAY = '[role="menu"], [role="dialog"], [role="listbox"]'

/**
 * Reads `g` and the key after it as the jump they are. The shell acts on the target; a page leaves
 * both alone, or `g e` on an issue would go to Issues and resolve the one being left.
 */
export function createJumpReader(windowMs: number) {
  let goAt = NEVER
  return ({ key, timeStamp }: Pick<KeyboardEvent, 'key' | 'timeStamp'>): JumpPart | null => {
    const isTarget = key !== 'g' && timeStamp - goAt < windowMs
    goAt = key === 'g' ? timeStamp : NEVER
    if (key === 'g') return 'start'
    return isTarget ? 'target' : null
  }
}

export function isInOverlay(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(OVERLAY) !== null
}

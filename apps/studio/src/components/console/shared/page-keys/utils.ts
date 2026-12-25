import { WALKING_KEYS } from './constants'
import type { JumpPart, KeyedMenus } from './types'

const NEVER = Number.NEGATIVE_INFINITY

/** A held key repeats. Walking a list goes on; an action would also take every item that moves up. */
export function isHeldAction({ key, repeat }: Pick<KeyboardEvent, 'key' | 'repeat'>): boolean {
  return repeat && !WALKING_KEYS.includes(key.toLowerCase())
}

/**
 * Reads `g` and the key after it as the jump they are. The shell acts on the target; a page leaves
 * both alone, or `g e` on an issue would go to Issues and resolve the one being left.
 */
export function createJumpReader(windowMs: number) {
  let goAt = NEVER
  return ({ key, timeStamp }: Pick<KeyboardEvent, 'key' | 'timeStamp'>): JumpPart | null => {
    // Caps Lock makes capitals of both letters.
    const isStart = key.toLowerCase() === 'g'
    const isTarget = !isStart && timeStamp - goAt < windowMs
    goAt = isStart ? timeStamp : NEVER
    if (isStart) return 'start'
    return isTarget ? 'target' : null
  }
}

/**
 * The buttons of the menus that have a key. The key presses the button: only then does the menu mark
 * its first choice, so that Enter takes it.
 */
export function createKeyedMenus<Menu extends string>(): KeyedMenus<Menu> {
  const buttons = new Map<Menu, HTMLElement>()
  return {
    open: (menu) => buttons.get(menu)?.click(),
    menuProps: (menu) => ({
      triggerRef: (button) => {
        if (button) buttons.set(menu, button)
        else buttons.delete(menu)
      },
      sticky: true,
    }),
  }
}

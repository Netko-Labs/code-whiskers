import { describe, expect, test } from 'bun:test'
import { createJumpReader, createKeyedMenus, isHeldAction } from './utils'

const press = (key: string, timeStamp: number) => ({ key, timeStamp })

describe('isHeldAction', () => {
  test('a key held too long on an item acts on that item alone', () => {
    expect(isHeldAction({ key: 'e', repeat: false })).toBe(false)
    for (const key of ['e', 'E', 's', 'a', 'i', 'x', 'Enter', 'Escape']) {
      expect(isHeldAction({ key, repeat: true })).toBe(true)
    }
  })

  test('held j, k, o and n keep walking, and the arrows: what is open follows the focus', () => {
    for (const key of ['j', 'k', 'o', 'n', 'J', 'ArrowDown', 'ArrowUp', 'Home', 'End']) {
      expect(isHeldAction({ key, repeat: true })).toBe(false)
    }
  })
})

describe('createJumpReader', () => {
  test('g and the key after it are a jump, the next one is the page’s again', () => {
    const jumpPartOf = createJumpReader(1_000)
    expect(jumpPartOf(press('g', 100))).toBe('start')
    expect(jumpPartOf(press('e', 400))).toBe('target')
    expect(jumpPartOf(press('e', 500))).toBeNull()
  })

  test('with Caps Lock on it is the same jump, and the page does not act on its second key', () => {
    const jumpPartOf = createJumpReader(1_000)
    expect(jumpPartOf(press('G', 100))).toBe('start')
    expect(jumpPartOf(press('E', 400))).toBe('target')
  })

  test('a key pressed as soon as the page has loaded is no jump', () => {
    expect(createJumpReader(1_000)(press('s', 40))).toBeNull()
  })

  test('a g pressed long ago no longer claims a key', () => {
    const jumpPartOf = createJumpReader(1_000)
    jumpPartOf(press('g', 0))
    expect(jumpPartOf(press('e', 1_000))).toBeNull()
  })

  test('a second g starts over', () => {
    const jumpPartOf = createJumpReader(1_000)
    jumpPartOf(press('g', 0))
    expect(jumpPartOf(press('g', 900))).toBe('start')
    expect(jumpPartOf(press('s', 1_500))).toBe('target')
  })
})

describe('createKeyedMenus', () => {
  const buttonThat = (click: () => void) => ({ click }) as HTMLElement

  test('the key of a menu presses its button, which marks the first choice for Enter', () => {
    const pressed: string[] = []
    const menus = createKeyedMenus<'snooze' | 'archive'>()
    menus.menuProps('snooze').triggerRef(buttonThat(() => pressed.push('snooze')))
    menus.menuProps('archive').triggerRef(buttonThat(() => pressed.push('archive')))
    menus.open('archive')
    expect(pressed).toEqual(['archive'])
  })

  test('a menu that has left the page answers no key', () => {
    const pressed: string[] = []
    const menus = createKeyedMenus<'snooze'>()
    menus.menuProps('snooze').triggerRef(buttonThat(() => pressed.push('snooze')))
    menus.menuProps('snooze').triggerRef(null)
    menus.open('snooze')
    expect(pressed).toEqual([])
  })

  test('the menu shows although its button is scrolled out of view', () => {
    expect(createKeyedMenus<'snooze'>().menuProps('snooze').sticky).toBe(true)
  })
})

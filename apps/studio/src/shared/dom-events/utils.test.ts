import { afterEach, describe, expect, test } from 'bun:test'
import { PAGE_GROUND } from './constants'
import { createStrayClickReader, isFocusAdrift, isHeldEnter, keepRevealed, onPress } from './utils'

const body = {} as HTMLElement
const holder = (...attributes: string[]) =>
  ({ hasAttribute: (name: string) => attributes.includes(name) }) as unknown as Element

describe('a focus nobody put there', () => {
  test('is on the window or on the page itself, and a row may take it back', () => {
    expect(isFocusAdrift({ activeElement: null, body })).toBe(true)
    expect(isFocusAdrift({ activeElement: body, body })).toBe(true)
    expect(isFocusAdrift({ activeElement: holder('tabindex', PAGE_GROUND), body })).toBe(true)
  })

  test('is never on a link, a field or a button', () => {
    expect(isFocusAdrift({ activeElement: holder('href'), body })).toBe(false)
  })
})

describe('a list that still grows', () => {
  const observers = globalThis.ResizeObserver
  let grow = () => {}

  afterEach(() => {
    globalThis.ResizeObserver = observers
  })

  /** A box of 100px over a list whose lit row starts at `top`. */
  function sidebar(row: { top: number }) {
    globalThis.ResizeObserver = class {
      constructor(report: ResizeObserverCallback) {
        grow = () => report([], this)
      }
      observe = () => grow()
      unobserve() {}
      disconnect() {
        grow = () => {}
      }
    }
    let scrolled = 0
    const at = (top: number, height: number) => () => ({
      left: 0,
      right: 0,
      top,
      bottom: top + height,
    })
    const scroller = Object.assign(new EventTarget(), {
      getBoundingClientRect: at(0, 100),
      scrollBy: ({ top = 0 }: ScrollToOptions) => {
        scrolled += top
      },
    }) as unknown as HTMLElement
    const item = { getBoundingClientRect: () => at(row.top - scrolled, 20)() }
    const stop = keepRevealed(scroller, {} as HTMLElement, () => item as unknown as HTMLElement)
    return { scroller, stop, scrolled: () => scrolled }
  }

  test('its lit row stays in view when what arrives late pushes it down', () => {
    const row = { top: 70 }
    const { scrolled } = sidebar(row)
    expect(scrolled()).toBe(0)
    row.top = 150
    grow()
    expect(scrolled()).toBe(70)
  })

  test('nobody who scrolls it is pulled back', () => {
    const row = { top: 70 }
    const { scroller, scrolled } = sidebar(row)
    scroller.dispatchEvent(new Event('wheel'))
    row.top = 150
    grow()
    expect(scrolled()).toBe(0)
  })
})

describe('the second half of a double click', () => {
  const control = (textContent: string) => {
    const element = { textContent, closest: () => element }
    return element as unknown as Element
  }

  /** A page with one thing under the pointer, which the test changes between two clicks. */
  function page(under: Element | null) {
    let now = under
    const isStray = createStrayClickReader(() => now)
    return {
      put: (next: Element | null) => {
        now = next
      },
      click: (timeStamp: number, detail = 1, clientX = 0) =>
        isStray({ timeStamp, detail, clientX, clientY: 0 }),
    }
  }

  test('does not take the next item along, by mouse however slow, and by finger', () => {
    const { click, put } = page(control('Done'))
    expect(click(0)).toBe(false)
    put(control('Done'))
    expect([click(900, 2), click(1_800, 3)]).toEqual([true, true])

    expect(click(5_000)).toBe(false)
    put(control('Done'))
    expect(click(5_250, 1, 12)).toBe(true)
    expect(click(5_600)).toBe(false)
  })

  test('does not take a decision back whose button now offers just that', () => {
    const button = control('Mute')
    const { click } = page(button)
    click(0)
    button.textContent = 'Arm'
    expect(click(200, 2)).toBe(true)
  })

  test('counts where nothing has moved: one page further, and another button close by', () => {
    const { click } = page(control('Next'))
    expect([click(0), click(150, 2), click(300, 3)]).toEqual([false, false, false])
  })

  test('is not a key, nor a press elsewhere or later', () => {
    const { click, put } = page(control('Done'))
    click(0)
    put(control('Done'))
    expect([click(50, 0), click(100, 1, 200), click(900)]).toEqual([false, false, false])
  })
})

test('Enter held down presses once, and still writes as many lines as it is held for', () => {
  const on = (tagName: string) => ({ tagName }) as unknown as EventTarget
  expect(isHeldEnter({ key: 'Enter', repeat: false, target: on('BUTTON') })).toBe(false)
  expect(isHeldEnter({ key: 'Enter', repeat: true, target: on('BUTTON') })).toBe(true)
  expect(isHeldEnter({ key: 'Enter', repeat: true, target: on('INPUT') })).toBe(true)
  expect(isHeldEnter({ key: 'Enter', repeat: true, target: on('TEXTAREA') })).toBe(false)
  expect(isHeldEnter({ key: 'ArrowDown', repeat: true, target: on('BUTTON') })).toBe(false)
})

test('a press is a key or the pointer going down, not one still held nor the page moving by', () => {
  const page = new EventTarget()
  let presses = 0
  const stop = onPress(page, () => {
    presses += 1
  })
  const isHeard = (event: Event) => {
    const before = presses
    page.dispatchEvent(event)
    return presses > before
  }
  expect(['keydown', 'pointerdown'].map((type) => isHeard(new Event(type)))).toEqual([true, true])
  expect(['keyup', 'pointermove', 'wheel'].some((type) => isHeard(new Event(type)))).toBe(false)
  expect(isHeard(Object.assign(new Event('keydown'), { repeat: true }))).toBe(false)
  stop()
  expect(isHeard(new Event('keydown'))).toBe(false)
})

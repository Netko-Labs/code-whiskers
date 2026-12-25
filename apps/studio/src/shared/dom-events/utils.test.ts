import { afterEach, describe, expect, test } from 'bun:test'
import { PAGE_GROUND } from './constants'
import { isFocusAdrift, keepRevealed, onFirstClick } from './utils'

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

test('a double click acts once, and so does a key', () => {
  const acted: number[] = []
  const click = onFirstClick(({ detail }) => acted.push(detail))
  click({ detail: 1 })
  click({ detail: 2 })
  expect(acted).toEqual([1])
  click({ detail: 0 })
  expect(acted).toEqual([1, 0])
})

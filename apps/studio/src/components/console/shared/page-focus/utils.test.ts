import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { PAGE_GROUND } from '@/shared/dom-events'
import { focusPage, focusPageToScroll, letGoOfPage } from './utils'

class FakeElement {
  log: string[] = []
  constructor(
    private attributes: string[] = [],
    private scroller: FakeElement | null = null,
  ) {}
  querySelector = () => this.scroller
  hasAttribute = (name: string) => this.attributes.includes(name)
  focus = ({ preventScroll }: FocusOptions) => this.log.push(`focus, still: ${preventScroll}`)
  blur = () => this.log.push('blur')
}
const asElement = (fake: FakeElement) => fake as unknown as HTMLElement

beforeAll(() => {
  Object.assign(globalThis, { HTMLElement: FakeElement })
})
afterAll(() => {
  Reflect.deleteProperty(globalThis, 'HTMLElement')
  Reflect.deleteProperty(globalThis, 'document')
})

describe('a page that takes the focus', () => {
  test('takes it on its scroller, so that the arrows move it, and nothing jumps', () => {
    const scroller = new FakeElement()
    const page = new FakeElement([], scroller)
    focusPage(asElement(page))
    expect([scroller.log, page.log]).toEqual([['focus, still: true'], []])
  })

  test('has no one scroller when it is two panes, so it is entered as a whole', () => {
    const page = new FakeElement()
    focusPage(asElement(page))
    expect(page.log).toEqual(['focus, still: true'])
  })
})

describe('a page that has the focus', () => {
  const pressedOn = (key: string, ...attributes: string[]) => {
    const target = new FakeElement(attributes)
    letGoOfPage({ key, target: asElement(target) })
    return target.log
  }

  test.each(['Tab', ' ', 'ArrowDown', 'PageUp', 'End'])('keeps it for %p', (key) => {
    expect(pressedOn(key, PAGE_GROUND)).toEqual([])
  })

  test.each(['s', '?', 'Enter', 'j'])('lets go before %p is handled', (key) => {
    expect(pressedOn(key, PAGE_GROUND)).toEqual(['blur'])
  })

  test('does not touch the focus of a button on it', () => {
    expect(pressedOn('Enter', 'aria-label')).toEqual([])
  })
})

describe('a key pressed while the focus is on nothing', () => {
  const pressedWith = (activeElement: FakeElement | null, key: string) => {
    const scroller = new FakeElement()
    const page = new FakeElement([PAGE_GROUND], scroller)
    Object.assign(globalThis, { document: { activeElement, getElementById: () => page } })
    focusPageToScroll({ key })
    return scroller.log
  }

  test.each([' ', 'ArrowDown', 'PageDown', 'End'])('scrolls the page when it is %p', (key) => {
    expect(pressedWith(null, key)).toEqual(['focus, still: true'])
  })

  test.each(['Tab', 'Enter', 'j'])('leaves the focus alone when it is %p', (key) => {
    expect(pressedWith(null, key)).toEqual([])
  })

  test('stays with the control that has the focus', () => {
    expect(pressedWith(new FakeElement(), 'ArrowDown')).toEqual([])
  })
})

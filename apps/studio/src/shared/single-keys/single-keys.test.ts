import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { unlessSilenced } from '@/shared/dom-events'
import { pathsWhere } from '@/shared/read-sources'
import { SINGLE_KEYS_STORAGE_KEY } from './constants'
import type { PressedKey } from './types'
import {
  areSingleKeys,
  areSingleKeysOn,
  isSingleKey,
  keepSingleKeys,
  restoreSingleKeys,
} from './utils'

const press = (key: string, held: Partial<PressedKey> = {}): KeyboardEvent =>
  ({ key, metaKey: false, ctrlKey: false, altKey: false, ...held }) as KeyboardEvent

test.each<[string, Partial<PressedKey>]>([
  ['e', {}],
  ['E', {}],
  ['?', {}],
  ['/', {}],
  ['ñ', {}],
  ['7', {}],
  ['[', { altKey: true }],
  ['[', { altKey: true, ctrlKey: true }],
])('speech input can press %s by accident', (key, held) => {
  expect(isSingleKey(press(key, held))).toBe(true)
})

test.each<[string, Partial<PressedKey>]>([
  ['k', { metaKey: true }],
  ['k', { ctrlKey: true }],
  [' ', {}],
  ['Enter', {}],
  ['Escape', {}],
  ['ArrowDown', {}],
  ['Tab', {}],
])('%j is none of them', (key, held) => {
  expect(isSingleKey(press(key, held))).toBe(false)
})

test('a shortcut counts by how it is written', () => {
  expect([['e'], ['g', 'o'], ['shift', 'e'], ['?']].map(areSingleKeys)).not.toContain(false)
  expect([['mod', 'k'], ['enter'], ['up'], ['escape']].map(areSingleKeys)).not.toContain(true)
})

describe('in a browser', () => {
  const attributes = new Map<string, string>()
  const stored = new Map<string, string>()
  const heard: string[] = []
  const onKey = unlessSilenced(({ key }) => heard.push(key))

  beforeEach(() => {
    for (const kept of [attributes, stored]) kept.clear()
    heard.length = 0
    Object.assign(globalThis, {
      document: {
        documentElement: {
          getAttribute: (name: string) => attributes.get(name) ?? null,
          setAttribute: (name: string, value: string) => attributes.set(name, value),
          removeAttribute: (name: string) => attributes.delete(name),
        },
      },
      window: {
        localStorage: {
          getItem: (key: string) => stored.get(key) ?? null,
          setItem: (key: string, value: string) => stored.set(key, value),
          removeItem: (key: string) => stored.delete(key),
        },
      },
    })
  })
  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'document')
    Reflect.deleteProperty(globalThis, 'window')
  })

  const pressAll = () => {
    for (const event of [press('e'), press('?'), press('k', { metaKey: true }), press('Enter')]) {
      onKey(event)
    }
    return heard.splice(0)
  }

  test('a letter does nothing while they are off, and ⌘K and Enter go on', () => {
    expect(pressAll()).toEqual(['e', '?', 'k', 'Enter'])
    keepSingleKeys(false)
    expect(pressAll()).toEqual(['k', 'Enter'])
    keepSingleKeys(true)
    expect(pressAll()).toEqual(['e', '?', 'k', 'Enter'])
  })

  test('they stay off for the next visit, and another tab hears of it', () => {
    keepSingleKeys(false)
    attributes.clear()
    expect(areSingleKeysOn()).toBe(true)
    restoreSingleKeys()
    expect(areSingleKeysOn()).toBe(false)
    stored.clear()
    restoreSingleKeys()
    expect(areSingleKeysOn()).toBe(true)
  })

  test('a browser that refuses to store anything keeps the setting for the visit', () => {
    Reflect.set(globalThis.window, 'localStorage', undefined)
    keepSingleKeys(false)
    expect(areSingleKeysOn()).toBe(false)
    restoreSingleKeys()
    expect(areSingleKeysOn()).toBe(false)
  })

  test('only this setting or clearing local storage changes the letters in another tab', () => {
    const storageArea = window.localStorage
    Reflect.set(storageArea, 'setItem', () => {
      throw new Error('Full')
    })
    keepSingleKeys(false)
    restoreSingleKeys({ key: 'theme', storageArea })
    expect(areSingleKeysOn()).toBe(false)
    restoreSingleKeys({ key: SINGLE_KEYS_STORAGE_KEY, storageArea: { ...storageArea } })
    expect(areSingleKeysOn()).toBe(false)
    restoreSingleKeys({ key: null, storageArea })
    expect(areSingleKeysOn()).toBe(true)
    stored.set(SINGLE_KEYS_STORAGE_KEY, 'off')
    restoreSingleKeys({ key: SINGLE_KEYS_STORAGE_KEY, storageArea })
    expect(areSingleKeysOn()).toBe(false)
  })
})

test('whoever listens to the keys of the page asks for them where the switch is', async () => {
  const listens = await pathsWhere('', (text) => text.includes("addEventListener('keydown'"))
  expect(listens).toEqual([
    'components/console/shared/page-focus/hooks/use-page-focus.ts',
    'shared/dom-events/hooks/use-dom-events.ts',
    'shared/dom-events/hooks/use-held-enter.ts',
  ])
})

test('a list that hears its keys through React asks for itself', async () => {
  const hears = await pathsWhere('', (text) =>
    text.includes('(event: KeyboardEvent<HTMLElement>) => {'),
  )
  expect(hears).toEqual([
    'components/console/telemetry/trace-detail/waterfall/lib/hooks/use-tree-focus.ts',
    'components/shared/data-list/lib/hooks/use-roving-focus.ts',
  ])
  expect(await pathsWhere('', (text) => text.includes('isSilenced(event)'))).toEqual(
    expect.arrayContaining(hears),
  )
})

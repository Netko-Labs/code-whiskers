import { SINGLE_KEYS_ATTRIBUTE, SINGLE_KEYS_OFF, SINGLE_KEYS_STORAGE_KEY } from './constants'
import type { PressedKey } from './types'

/**
 * A letter, digit or sign without ⌘ or Ctrl, which speech input can press by accident. A sign may
 * need Option, or AltGr, which reads as Ctrl and Alt. Space is none: it scrolls and presses.
 */
export const isSingleKey = ({ key, metaKey, ctrlKey, altKey }: PressedKey): boolean =>
  /^\S$/u.test(key) && !metaKey && (!ctrlKey || altKey)

/** The same of the keys a shortcut is written with, `g` + `o` and `shift` + `e` included. */
export const areSingleKeys = (keys: string[]): boolean =>
  keys.every((key) => key.length === 1 || key === 'shift')

export const areSingleKeysOn = (): boolean =>
  document.documentElement.getAttribute(SINGLE_KEYS_ATTRIBUTE) !== SINGLE_KEYS_OFF

export const isSilenced = (event: PressedKey): boolean => isSingleKey(event) && !areSingleKeysOn()

export function applySingleKeys(isOn: boolean): void {
  if (isOn) document.documentElement.removeAttribute(SINGLE_KEYS_ATTRIBUTE)
  else document.documentElement.setAttribute(SINGLE_KEYS_ATTRIBUTE, SINGLE_KEYS_OFF)
}

/** Follow this setting in other tabs, including a clear of all local storage. */
export function restoreSingleKeys(event?: Pick<StorageEvent, 'key' | 'storageArea'>): void {
  if (event && event.key !== null && event.key !== SINGLE_KEYS_STORAGE_KEY) return
  try {
    const storage = window.localStorage
    if (event && event.storageArea !== storage) return
    applySingleKeys(storage.getItem(SINGLE_KEYS_STORAGE_KEY) !== SINGLE_KEYS_OFF)
  } catch {
    // A refused read leaves this visit's choice alone.
  }
}

export function keepSingleKeys(isOn: boolean): void {
  applySingleKeys(isOn)
  try {
    if (isOn) window.localStorage.removeItem(SINGLE_KEYS_STORAGE_KEY)
    else window.localStorage.setItem(SINGLE_KEYS_STORAGE_KEY, SINGLE_KEYS_OFF)
  } catch {
    // Storage can be refused; the setting holds for this visit.
  }
}

export function subscribeSingleKeys(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: [SINGLE_KEYS_ATTRIBUTE] })
  return () => observer.disconnect()
}

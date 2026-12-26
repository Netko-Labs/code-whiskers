import { useSyncExternalStore } from 'react'
import type { SingleKeysState } from '../types'
import { areSingleKeysOn, keepSingleKeys, subscribeSingleKeys } from '../utils'

export function useSingleKeys(): SingleKeysState {
  const isOn = useSyncExternalStore(subscribeSingleKeys, areSingleKeysOn, () => true)
  return { isOn, setOn: keepSingleKeys }
}

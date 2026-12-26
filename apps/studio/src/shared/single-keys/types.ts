export type PressedKey = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey'>

export type SingleKeysState = {
  isOn: boolean
  setOn: (isOn: boolean) => void
}

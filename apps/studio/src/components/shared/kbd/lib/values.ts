export const MAC_KEY_LABELS: Record<string, string> = {
  mod: '⌘',
  shift: '⇧',
  alt: '⌥',
  ctrl: '⌃',
}

export const KEY_LABELS: Record<string, string> = {
  mod: 'Ctrl',
  shift: 'Shift',
  alt: 'Alt',
  ctrl: 'Ctrl',
  enter: '↵',
  escape: 'Esc',
  backspace: '⌫',
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
  space: 'Space',
}

/** One key cap, small enough for a line of `text-2xs`. */
export const KEY_CAP = 'min-w-[18px] px-1 font-mono text-[10px]'

export const APPLE_PLATFORM = /Mac|iPhone|iPad/

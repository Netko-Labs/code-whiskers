export type ShortcutProps = {
  /** Lowercase key names; `mod` is ⌘ on Apple platforms and Ctrl elsewhere. */
  keys: string[]
  className?: string
}

export type ButtonKeyProps = {
  name: string
  /** On the filled button, whose color it then takes. */
  isOnFill?: boolean
}

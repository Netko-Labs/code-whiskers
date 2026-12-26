import type { Button } from '@code-whiskers/ui/components/button'
import type { ComponentProps } from 'react'

export type ShortcutButtonProps =
  | ({ isPlain?: never } & ComponentProps<typeof Button>)
  | ({ isPlain: true } & ComponentProps<'button'>)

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

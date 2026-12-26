import { Button } from '@code-whiskers/ui/components/button'
import { areSingleKeys, useSingleKeys } from '@/shared/single-keys'
import type { ShortcutButtonProps } from './lib'

/** Keep named keys and combinations when the reader switches off single letters. */
export function ShortcutButton(props: ShortcutButtonProps) {
  const { isOn } = useSingleKeys()
  const keys = props['aria-keyshortcuts']
  const active = isOn
    ? keys
    : keys
        ?.split(' ')
        .filter((key) => !areSingleKeys([key]))
        .join(' ') || undefined

  if (props.isPlain) {
    const { isPlain, ...button } = props
    return <button {...button} aria-keyshortcuts={active} />
  }
  return <Button {...props} aria-keyshortcuts={active} />
}

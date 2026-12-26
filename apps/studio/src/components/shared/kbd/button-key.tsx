import { Kbd } from '@code-whiskers/ui/components/kbd'
import { cn } from '@code-whiskers/ui/lib/utils'
import { areSingleKeys } from '@/shared/single-keys'
import { type ButtonKeyProps, KEY_CAP, keyLabel, SINGLE_KEY, useIsMac } from './lib'

/** On the button or link a key presses, whose `aria-keyshortcuts` tells a screen reader the same. */
export function ButtonKey({ name, isOnFill = false }: ButtonKeyProps) {
  const isMac = useIsMac()

  return (
    <Kbd
      aria-hidden
      className={cn(
        KEY_CAP,
        'pointer-coarse:hidden',
        areSingleKeys([name]) && SINGLE_KEY,
        isOnFill && 'bg-primary-foreground/15 text-primary-foreground/80',
      )}
    >
      {keyLabel(name, isMac)}
    </Kbd>
  )
}

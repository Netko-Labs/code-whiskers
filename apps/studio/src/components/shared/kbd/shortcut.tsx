import { Kbd, KbdGroup } from '@code-whiskers/ui/components/kbd'
import { cn } from '@code-whiskers/ui/lib/utils'
import { areSingleKeys } from '@/shared/single-keys'
import { KEY_CAP, keyLabel, type ShortcutProps, SINGLE_KEY, useIsMac } from './lib'

/** The keys that do the same as the thing it sits on. Under a finger there are none to press. */
export function Shortcut({ keys, className }: ShortcutProps) {
  const isMac = useIsMac()

  return (
    <KbdGroup
      className={cn('shrink-0 pointer-coarse:hidden', areSingleKeys(keys) && SINGLE_KEY, className)}
    >
      {keys.map((key) => (
        <Kbd key={key} className={KEY_CAP}>
          {keyLabel(key, isMac)}
        </Kbd>
      ))}
    </KbdGroup>
  )
}

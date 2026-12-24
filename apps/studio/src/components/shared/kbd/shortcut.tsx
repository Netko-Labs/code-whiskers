import { Kbd, KbdGroup } from '@code-whiskers/ui/components/kbd'
import { cn } from '@code-whiskers/ui/lib/utils'
import { keyLabel, type ShortcutProps, useIsMac } from './lib'

/** The keys that do the same as the thing it sits on. Under a finger there are none to press. */
export function Shortcut({ keys, className }: ShortcutProps) {
  const isMac = useIsMac()

  return (
    <KbdGroup className={cn('shrink-0 pointer-coarse:hidden', className)}>
      {keys.map((key) => (
        <Kbd key={key} className="min-w-[18px] px-1 font-mono text-[10px]">
          {keyLabel(key, isMac)}
        </Kbd>
      ))}
    </KbdGroup>
  )
}

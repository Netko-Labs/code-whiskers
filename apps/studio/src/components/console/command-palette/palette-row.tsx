import { CommandItem } from '@code-whiskers/ui/components/command'
import { Shortcut } from '@/components/shared/kbd'
import { StateRing } from '@/components/shared/status'
import { type PaletteRowProps, wordsOf } from './lib'

export function PaletteRow({ command, onOpen }: PaletteRowProps) {
  const { label, hint, shortcut } = command

  return (
    <CommandItem value={command.id} keywords={wordsOf(command)} onSelect={() => onOpen(command)}>
      <span className="flex size-4 shrink-0 items-center justify-center text-muted-foreground">
        {command.ring ? (
          <StateRing {...command.ring} />
        ) : (
          <command.icon className="size-4" stroke={1.75} />
        )}
      </span>
      <span dir="auto" className="min-w-0 flex-1 truncate text-left">
        {label}
      </span>
      {hint && (
        <span className="min-w-0 max-w-[45%] shrink-0 truncate font-mono text-2xs text-muted-foreground">
          {hint}
        </span>
      )}
      {shortcut && <Shortcut keys={shortcut} />}
    </CommandItem>
  )
}

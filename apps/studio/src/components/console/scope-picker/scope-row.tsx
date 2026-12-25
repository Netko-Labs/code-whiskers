import { CommandItem } from '@code-whiskers/ui/components/command'
import { cn } from '@code-whiskers/ui/lib/utils'
import { IconCheck } from '@tabler/icons-react'
import { formatInteger } from '@/components/shared/stats'
import { EVERYTHING, type ScopeRowProps } from './lib'

export function ScopeRow({ choice, isCurrent, onPick }: ScopeRowProps) {
  const { value, label, owner, count, isFloor } = choice

  return (
    <CommandItem
      value={value ?? EVERYTHING}
      keywords={[label, value ?? '']}
      aria-current={isCurrent || undefined}
      onSelect={() => onPick(choice)}
      className="h-control"
    >
      <span title={value ?? undefined} className="min-w-0 flex-1 truncate">
        {label}
        {owner && <span className="pl-2 text-2xs text-muted-foreground">{owner}</span>}
      </span>
      {!!count && (
        <span className="shrink-0 font-mono text-2xs text-muted-foreground tabular-nums">
          {`${formatInteger(count)}${isFloor ? '+' : ''}`}
          <span className="sr-only">{count === 1 ? ' needs you' : ' need you'}</span>
        </span>
      )}
      <IconCheck className={cn('size-3.5 shrink-0', !isCurrent && 'invisible')} stroke={1.75} />
    </CommandItem>
  )
}

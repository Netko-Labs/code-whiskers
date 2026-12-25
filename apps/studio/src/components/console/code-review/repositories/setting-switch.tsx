import { Switch } from '@code-whiskers/ui/components/switch'
import { cn } from '@code-whiskers/ui/lib/utils'
import { ROW_CONTROL } from '@/components/shared/data-list'
import type { SettingSwitchProps } from './lib'

/** The switch with the word for what it does now; the word is part of the target. */
export function SettingSwitch({ label, words, isOn, onSwitch }: SettingSwitchProps) {
  return (
    <label
      className={cn(
        ROW_CONTROL,
        'flex shrink-0 cursor-pointer items-center gap-2 self-stretch whitespace-nowrap text-2xs',
        isOn ? 'text-foreground' : 'text-muted-foreground',
      )}
    >
      <Switch size="sm" checked={isOn} onCheckedChange={onSwitch} aria-label={label} />
      {words}
    </label>
  )
}

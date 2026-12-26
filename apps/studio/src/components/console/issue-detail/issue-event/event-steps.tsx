import { ButtonGroup } from '@code-whiskers/ui/components/button-group'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { ShortcutButton } from '@/components/shared/kbd'
import { useSingleKeys } from '@/shared/single-keys'
import { type EventStepsProps, useEventKeys } from '../lib'

export function EventSteps({ state }: EventStepsProps) {
  useEventKeys(state)
  const { isOn } = useSingleKeys()

  return (
    <ButtonGroup>
      <ShortcutButton
        variant="outline"
        size="icon-xs"
        aria-label="Older event"
        aria-keyshortcuts="o"
        title={isOn ? 'Older event · O' : 'Older event'}
        disabled={!state.goOlder}
        onClick={() => state.goOlder?.()}
      >
        <IconChevronLeft stroke={1.75} />
      </ShortcutButton>
      <ShortcutButton
        variant="outline"
        size="icon-xs"
        aria-label="Newer event"
        aria-keyshortcuts="n"
        title={isOn ? 'Newer event · N' : 'Newer event'}
        disabled={!state.goNewer}
        onClick={() => state.goNewer?.()}
      >
        <IconChevronRight stroke={1.75} />
      </ShortcutButton>
    </ButtonGroup>
  )
}

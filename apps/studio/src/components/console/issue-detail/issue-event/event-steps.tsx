import { Button } from '@code-whiskers/ui/components/button'
import { ButtonGroup } from '@code-whiskers/ui/components/button-group'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { type EventStepsProps, useEventKeys } from '../lib'

export function EventSteps({ state }: EventStepsProps) {
  useEventKeys(state)

  return (
    <ButtonGroup>
      <Button
        variant="outline"
        size="icon-xs"
        aria-label="Older event"
        aria-keyshortcuts="o"
        title="Older event · O"
        disabled={!state.goOlder}
        onClick={() => state.goOlder?.()}
      >
        <IconChevronLeft stroke={1.75} />
      </Button>
      <Button
        variant="outline"
        size="icon-xs"
        aria-label="Newer event"
        aria-keyshortcuts="n"
        title="Newer event · N"
        disabled={!state.goNewer}
        onClick={() => state.goNewer?.()}
      >
        <IconChevronRight stroke={1.75} />
      </Button>
    </ButtonGroup>
  )
}

import { Button } from '@code-whiskers/ui/components/button'
import { IconArrowBackUp } from '@tabler/icons-react'
import { ButtonKey } from '@/components/shared/kbd'
import { useFocusAround } from '@/shared/dom-events'
import type { IssueActionsPartProps } from '../lib'

export function IssueReopen({ actions }: IssueActionsPartProps) {
  const leaveFocusAround = useFocusAround()

  return (
    <Button
      size="sm"
      aria-keyshortcuts="e"
      onClick={({ currentTarget }) => {
        leaveFocusAround(currentTarget)
        actions.reopen()
      }}
    >
      <IconArrowBackUp stroke={1.75} />
      Reopen
      <ButtonKey name="e" isOnFill />
    </Button>
  )
}

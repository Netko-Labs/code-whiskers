import { Button } from '@code-whiskers/ui/components/button'
import { IconRefresh } from '@tabler/icons-react'
import { useRetryState } from '@/components/shared/empty-state'
import { ShortcutButton } from '@/components/shared/kbd'
import { AssignMenu } from '../../shared/assign-menu'
import type { IssueActionsPartProps } from '../lib'

/** Who has it. When that did not load it says so: a plain "Assign" would claim that nobody has. */
export function IssueAssign({ actions }: IssueActionsPartProps) {
  const { isRetrying, label } = useRetryState()

  if (actions.assigneeStatus === 'failed') {
    return (
      <Button variant="outline" size="sm" title={label} onClick={actions.retryAssignee}>
        <IconRefresh className={isRetrying ? 'animate-spin' : undefined} stroke={1.75} />
        <span>
          Assignee<span className="@max-2xl:sr-only"> did not load</span>
        </span>
      </Button>
    )
  }
  return (
    <AssignMenu
      {...actions.menuProps('assign')}
      assigneeUserId={actions.assigneeUserId}
      onAssign={actions.assign}
      shortcut="i"
      trigger={
        <ShortcutButton
          variant="outline"
          size="sm"
          aria-keyshortcuts="i"
          disabled={actions.assigneeStatus !== 'ready'}
          className="min-w-0 max-w-max grow basis-20"
        />
      }
    />
  )
}
